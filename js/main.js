/**
 * Hollow Meridian — main entry.
 * Wires audio, input, assets, world simulation, and renderer together, runs the
 * game loop, and drives the DOM overlays (menu, HUD with hearts/score/stats,
 * game over / victory summary, and settings).
 */
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Assets } from './assets.js';
import { World, MAX_WAVES } from './world.js';
import { Renderer } from './render.js';
import { loadSettings, saveSettings, SET } from './settings.js';

const HEART_SVG = (full) => `
  <svg class="heart ${full ? 'full' : 'empty'}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill="${full ? '#d83a2c' : 'rgba(20, 14, 12, 0.7)'}"
      stroke="${full ? '#f5b96b' : '#7b6a58'}"
      stroke-width="1.6"/>
  </svg>
`;

const fmtTime = (frames) => {
  const secs = Math.max(0, Math.floor(frames / 60));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const padScore = (n) => String(Math.max(0, Math.round(n))).padStart(5, '0');

export class Game {
  constructor(){
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');

    this.assets = new Assets();
    this.renderer = new Renderer(this.canvas, this.assets);
    this.world = new World(this.canvas.clientWidth || window.innerWidth, this.canvas.clientHeight || window.innerHeight);

    this.state = 'MENU'; // MENU | PLAYING | (world handles GAMEOVER / VICTORY)
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._lastRev = -1;
    this._lastEm = -1;
    this._lastWave = -1;
    this._lastPips = -1;

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      Input.handleMouseMove(r, e.clientX, e.clientY);
    });
    this.canvas.addEventListener('mousedown', e => Input.handleMouseBtn(e.button, true));
    this.canvas.addEventListener('mouseup', e => Input.handleMouseBtn(e.button, false));

    this.menuTime = 0;
    this.menuCam = { x: 40, y: 20, z: 1.08, ky: 0.66 };

    loadSettings();
    this.bindUI();

    // global pause toggle (during active play) and R return after end
    window.addEventListener('keydown', e => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.state === 'PLAYING' &&
          this.world.state === 'PLAYING'){
        if (!this.world.paused) this.togglePause();
        else this.closeSettings();
      } else if (e.code === 'KeyR' && this.state === 'PLAYING' &&
          (this.world.state === 'GAMEOVER' || this.world.state === 'VICTORY')){
        this.showMenu();
      }
    });

    this.boot();
  }

  async boot(){
    const loadPromise = this.assets.load();
    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
    try {
      await loadPromise;
    } catch (error) {
      console.warn('Some sprite assets failed to load, using fallback figures:', error);
    }
  }

  resize(){
    const r = this.canvas.getBoundingClientRect();
    this.w = r.width || window.innerWidth;
    this.h = r.height || window.innerHeight;
    this.renderer.resize(this.w, this.h, this.dpr);
    this.world.w = this.w;
    this.world.h = this.h;
  }

  syncSoundLabels(){
    const menuBtn = document.getElementById('btnSound');
    const hudBtn = document.getElementById('btnSoundHud');
    if (menuBtn) menuBtn.textContent = 'Sound: ' + (Audio.mute ? 'Off' : 'On');
    if (hudBtn) hudBtn.textContent = Audio.mute ? 'Muted' : 'Sound';
  }

  bindUI(){
    document.getElementById('btnStart').onclick = () => this.start();
    document.getElementById('btnControls').onclick = () => {
      document.getElementById('controls').classList.toggle('hidden');
    };
    const toggleMute = () => {
      Audio.setMute(!Audio.mute);
      this.syncSoundLabels();
    };
    document.getElementById('btnSound').onclick = toggleMute;
    document.getElementById('btnSoundHud').onclick = toggleMute;
    document.getElementById('btnPauseHud').onclick = () => this.togglePause();

    document.getElementById('abilityQ').onclick = () => {
      const P = this.world.player;
      if (this.state === 'PLAYING' && this.world.state === 'PLAYING' && !this.world.paused &&
          P.em >= 2 && P.at <= 0 && P.dd <= 0 && P.stun <= 0) {
        P.em -= 2;
        P.shock = true;
        P.at = 20;
        P.atMax = 20;
        P.atkCd = 14;
        P.ab = 0;
        Audio.shock();
      }
    };

    document.getElementById('btnPlayAgain').onclick = () => this.start();
    document.getElementById('btnRestart').onclick = () => this.showMenu();

    // Settings panel (DOM overlay)
    const sVol = document.getElementById('s_vol');
    const sZoom = document.getElementById('s_zoom');
    const sShake = document.getElementById('s_shake');
    const sAtm = document.getElementById('s_atm');
    const sDmg = document.getElementById('s_dmg');
    const sDiff = document.getElementById('s_diff');

    const applySettings = () => {
      SET.vol = parseFloat(sVol.value) / 100;
      SET.zoom = parseFloat(sZoom.value) / 100;
      SET.shake = Number(sShake.value);
      SET.atm = Number(sAtm.value);
      SET.dmg = Number(sDmg.value);
      SET.diff = Number(sDiff.value);
      document.getElementById('volVal').textContent = Math.round(SET.vol * 100) + '%';
      document.getElementById('zoomVal').textContent = Math.round(SET.zoom * 100) + '%';
      Audio.setVolume(SET.vol);
      saveSettings();
    };

    [sVol, sZoom, sShake, sAtm, sDmg, sDiff].forEach(el => {
      el.addEventListener('input', applySettings);
    });
    sVol.value = SET.vol * 100;
    sZoom.value = SET.zoom * 100;
    sShake.value = String(SET.shake);
    sAtm.value = String(SET.atm);
    sDmg.value = String(SET.dmg);
    sDiff.value = String(SET.diff);
    document.getElementById('volVal').textContent = Math.round(SET.vol * 100) + '%';
    document.getElementById('zoomVal').textContent = Math.round(SET.zoom * 100) + '%';
    this.syncSoundLabels();

    document.getElementById('btnSettings').onclick = () => this.openSettings(false);
    document.getElementById('rs').onclick = () => this.closeSettings();
    document.getElementById('rt').onclick = () => { this.closeSettings(); this.start(); };
    document.getElementById('qt').onclick = () => { this.closeSettings(); this.showMenu(); };
  }

  start(){
    Audio.init();
    this.state = 'PLAYING';
    this.world.reset();
    this._lastRev = -1;
    this._lastEm = -1;
    this._lastWave = -1;
    this._lastPips = -1;
    Audio.waveStart();
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('gameover').classList.add('hidden');
    this.updateHUD();
  }

  showMenu(){
    this.state = 'MENU';
    this.world.state = 'MENU';
    document.getElementById('gameover').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('menu').classList.remove('hidden');
    document.getElementById('controls').classList.add('hidden');
    document.getElementById('pm').classList.add('hidden');
    this.world.player.reset();
    this.world.enemies = [];
    this.world.hazards = [];
    this.world.paused = false;
  }

  openSettings(inGame){
    const pm = document.getElementById('pm');
    pm.classList.remove('hidden');
    document.getElementById('rt').style.display = inGame ? '' : 'none';
    document.getElementById('qt').style.display = inGame ? '' : 'none';
    document.getElementById('rs').textContent = inGame ? 'Resume' : 'Back';
    this.world.paused = inGame;
  }

  closeSettings(){
    document.getElementById('pm').classList.add('hidden');
    this.world.paused = false;
  }

  togglePause(){
    if (this.world.paused) this.closeSettings();
    else this.openSettings(true);
  }

  loop(now){
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;

    if (this.state === 'MENU') {
      this.menuTime += dt * 60;
      this.menuCam.x = 40 + Math.sin(this.menuTime * 0.008) * 32;
      this.menuCam.y = 20 + Math.cos(this.menuTime * 0.006) * 16;
      this.renderer.drawAttractor(this.menuTime, this.menuCam);
    } else {
      this.world.update(Input, Audio);
      this.renderer.draw(this.world);
      this.updateHUD();
    }

    Input.update();
    requestAnimationFrame(t => this.loop(t));
  }

  updateHUD(){
    const W = this.world;
    const P = W.player;

    // Health bar + numeric value
    const hpClamped = Math.max(0, Math.round(P.hp));
    const hpBar = document.querySelector('.bar.health');
    document.getElementById('barHp').style.width = (hpClamped / P.maxHp * 100) + '%';
    document.getElementById('valHp').textContent = `${hpClamped}/${P.maxHp}`;
    hpBar.classList.toggle('low', hpClamped > 0 && hpClamped < 30);

    // Posture bar + broken label
    const poClamped = Math.max(0, Math.min(100, Math.round(P.po)));
    document.getElementById('barPo').style.width = (P.stun > 0 ? 100 : poClamped) + '%';
    const labelPo = document.getElementById('labelPo');
    if (P.stun > 0) {
      labelPo.textContent = 'Posture Broken';
      labelPo.classList.add('broken');
      document.getElementById('valPo').textContent = 'STUN';
    } else {
      labelPo.textContent = 'Posture';
      labelPo.classList.remove('broken');
      document.getElementById('valPo').textContent = `${poClamped}%`;
    }

    // Lives rendered as crisp SVG hearts (only re-render on change)
    if (P.rev !== this._lastRev) {
      const res = document.getElementById('resurrect');
      let html = '';
      for (let i = 0; i < 3; i++) html += HEART_SVG(i < P.rev);
      res.innerHTML = html;
      document.getElementById('livesCount').textContent = `${P.rev}/3`;
      if (this._lastRev !== -1) {
        const idx = Math.max(0, Math.min(2, P.rev > this._lastRev ? P.rev - 1 : P.rev));
        const heart = res.children[idx];
        if (heart) {
          heart.classList.add('pulse');
          setTimeout(() => heart.classList.remove('pulse'), 220);
        }
      }
      this._lastRev = P.rev;
    }

    // Spirit emblems (diamond pips + numeric readout)
    if (P.em !== this._lastEm) {
      const el = document.getElementById('emblems');
      el.innerHTML = '';
      for (let i = 0; i < 6; i++) {
        const b = document.createElement('div');
        b.className = 'emblem' + (i < P.em ? ' filled' : '');
        el.appendChild(b);
      }
      document.getElementById('valEm').textContent = `${P.em}/6`;
      this._lastEm = P.em;
    }

    const q = document.getElementById('abilityQ');
    q.className = 'ability' + (P.em >= 2 ? ' ready' : '');

    // Top-center scoreboard & wave progress
    document.getElementById('scoreVal').textContent = padScore(W.score || 0);
    document.getElementById('bestVal').textContent = padScore(W.bestScore || 0);
    const waveDisplay = Math.min(MAX_WAVES, W.wave + 1);
    document.getElementById('wave').textContent = `Wave ${waveDisplay} / ${MAX_WAVES}`;
    if (waveDisplay !== this._lastWave) {
      const wp = document.getElementById('wavePips');
      wp.innerHTML = '';
      for (let i = 1; i <= MAX_WAVES; i++) {
        const d = document.createElement('span');
        d.className = 'wave-pip' + (i < waveDisplay ? ' done' : (i === waveDisplay ? ' current' : ''));
        wp.appendChild(d);
      }
      this._lastWave = waveDisplay;
    }
    document.getElementById('hudTime').textContent = fmtTime(W.S.t);
    const aliveCount = W.enemies.filter(e => !e.dead || e.reviveT > 0).length;
    document.getElementById('hudFoes').textContent = aliveCount === 1 ? '1 foe' : `${aliveCount} foes`;

    // Top-right combat tally
    document.getElementById('stKills').textContent = W.kills;
    document.getElementById('stDeflects').textContent = W.S.df;
    document.getElementById('stPerfect').textContent = W.S.pf;
    document.getElementById('stCounters').textContent = W.S.cn;
    document.getElementById('stStreak').textContent = `${W.combo || 0}×`;

    // Boss bar
    const boss = W.enemies.find(e => e.k === 'boss' && !e.dead);
    const bossDOM = document.getElementById('boss');
    if (boss) {
      bossDOM.classList.remove('hidden');
      document.getElementById('bossName').textContent = boss.name || 'Matsuri, the Lantern Duelist';
      document.getElementById('bossPhase').textContent = boss.phase === 2 ? 'Phase II' : 'Phase I';
      const bhp = Math.max(0, Math.round(boss.hp));
      document.getElementById('barBossHp').style.width = (bhp / boss.mhp * 100) + '%';
      document.getElementById('barBossPo').style.width = (Math.max(0, boss.po) / 100 * 100) + '%';
      document.getElementById('valBossHp').textContent = `${bhp} / ${boss.mhp}`;
      if (boss.pips !== this._lastPips) {
        const pips = document.getElementById('bossPips');
        pips.innerHTML = '';
        for (let i = 0; i < 2; i++) {
          const p = document.createElement('div');
          p.className = 'pip' + (i < boss.pips ? ' lit' : '');
          pips.appendChild(p);
        }
        this._lastPips = boss.pips;
      }
    } else {
      bossDOM.classList.add('hidden');
      this._lastPips = -1;
    }

    // Score / combo feedback toast
    const toast = document.getElementById('scoreToast');
    toast.classList.toggle('boss-active', !!boss);
    if (W.lastScoreT > 0 && W.lastScoreGain > 0 && W.state === 'PLAYING') {
      toast.classList.remove('hidden');
      document.getElementById('toastPts').textContent = `+${W.lastScoreGain}`;
      document.getElementById('toastLabel').textContent = W.lastScoreLabel || '';
      document.getElementById('toastChain').textContent = W.combo >= 3 ? `${W.combo}× chain` : '';
    } else {
      toast.classList.add('hidden');
    }

    // Game over / Victory modal
    if (W.state === 'GAMEOVER' || W.state === 'VICTORY') {
      const go = document.getElementById('gameover');
      go.classList.remove('hidden');
      document.getElementById('hud').classList.add('hidden');
      const title = document.getElementById('goTitle');
      const sub = document.getElementById('goSub');
      const hint = document.getElementById('goHint');
      if (W.state === 'VICTORY') {
        title.textContent = '勝';
        title.className = 'big win';
        sub.textContent = 'The Lantern Duelist is slain.';
      } else {
        title.textContent = '死';
        title.className = 'big';
        sub.textContent = 'You fell.';
      }
      document.getElementById('endScore').textContent = (W.score || 0).toLocaleString();
      document.getElementById('endBest').textContent = (W.bestScore || 0).toLocaleString();
      document.getElementById('endNewBest').classList.toggle('hidden', !W.isNewBest || !(W.score > 0));
      document.getElementById('endTime').textContent = fmtTime(W.S.t);
      document.getElementById('endWave').textContent = `${waveDisplay}/${MAX_WAVES}`;
      document.getElementById('endKills').textContent = W.kills;
      document.getElementById('endDeflects').textContent = W.S.df;
      document.getElementById('endPerfect').textContent = W.S.pf;
      document.getElementById('endDeathblows').textContent = W.S.db;
      document.getElementById('endCounters').textContent = W.S.cn;
      document.getElementById('endStreak').textContent = `${W.bestCombo || 0}×`;
      const acc = W.S.swings ? Math.round((W.S.hits / W.S.swings) * 100) : 0;
      document.getElementById('endAcc').textContent = `${acc}%`;
      hint.textContent = 'Press R to return to the menu.';
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
