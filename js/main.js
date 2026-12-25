/**
 * Hollow Meridian — main entry.
 * Wires audio, input, world simulation and renderer together, runs the
 * game loop and drives the DOM overlays (menu, HUD, game over, settings).
 */
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Assets } from './assets.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { loadSettings, saveSettings, SET } from './settings.js';

export class Game {
  constructor(){
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');

    this.assets = new Assets();
    this.renderer = new Renderer(this.canvas, this.assets);
    this.world = new World(this.canvas.clientWidth, this.canvas.clientHeight);

    this.state = 'MENU'; // MENU | PLAYING (world handles GAMEOVER / VICTORY)
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.ready = false;
    this.menuTime = 0;
    this.menuCam = { x: 0, y: 40, z: 1.25, ky: 0.62 };

    loadSettings();
    Audio.mute = !!SET.mute;
    Audio.setVolume(SET.vol);

    this.bindUI();
    this.syncSettingsUI();

    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      Input.handleMouseMove(r, e.clientX, e.clientY);
    });
    this.canvas.addEventListener('mousedown', e => Input.handleMouseBtn(e.button, true));
    this.canvas.addEventListener('mouseup', e => Input.handleMouseBtn(e.button, false));

    // Global keyboard shortcuts.
    window.addEventListener('keydown', e => {
      if (e.code === 'KeyR' && this.state === 'PLAYING' &&
          (this.world.state === 'GAMEOVER' || this.world.state === 'VICTORY')){
        e.preventDefault();
        this.showMenu();
        return;
      }
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.state === 'PLAYING' &&
          this.world.state === 'PLAYING'){
        e.preventDefault();
        if (!this.world.paused) this.togglePause();
        else this.closeSettings();
      }
    });

    this.last = performance.now();
    this.init();
  }

  async init(){
    try {
      await this.assets.load();
    } catch (error) {
      console.warn('Failed to load all assets, using procedural fallback:', error);
    }
    this.ready = true;
    this.resize();
    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  resize(){
    const r = this.canvas.getBoundingClientRect();
    this.w = r.width || window.innerWidth || 1280;
    this.h = r.height || window.innerHeight || 720;
    this.renderer.resize(this.w, this.h, this.dpr);
    this.world.w = this.w;
    this.world.h = this.h;
  }

  syncSettingsUI(){
    const sVol = document.getElementById('s_vol');
    const sZoom = document.getElementById('s_zoom');
    const sShake = document.getElementById('s_shake');
    const sAtm = document.getElementById('s_atm');
    const sDmg = document.getElementById('s_dmg');
    const sDiff = document.getElementById('s_diff');
    sVol.value = SET.vol * 100;
    sZoom.value = SET.zoom * 100;
    sShake.value = String(SET.shake);
    sAtm.value = String(SET.atm);
    sDmg.value = String(SET.dmg);
    sDiff.value = String(SET.diff);
    document.getElementById('volVal').textContent = Math.round(SET.vol * 100) + '%';
    document.getElementById('zoomVal').textContent = Math.round(SET.zoom * 100) + '%';
    document.getElementById('btnSound').textContent = 'Sound: ' + (SET.mute ? 'Off' : 'On');
  }

  bindUI(){
    document.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => Audio.uiClick());
    });

    document.getElementById('btnStart').onclick = () => this.start();
    document.getElementById('btnControls').onclick = () => {
      const c = document.getElementById('controls');
      c.classList.toggle('hidden');
      document.getElementById('btnControls').setAttribute('aria-expanded', String(!c.classList.contains('hidden')));
    };

    const snd = document.getElementById('btnSound');
    snd.onclick = () => {
      Audio.setMute(!Audio.mute);
      snd.textContent = 'Sound: ' + (Audio.mute ? 'Off' : 'On');
      saveSettings();
      if (!Audio.mute) Audio.uiClick();
    };
    document.getElementById('btnRestart').onclick = () => this.showMenu();

    const sVol = document.getElementById('s_vol');
    const sZoom = document.getElementById('s_zoom');
    const sShake = document.getElementById('s_shake');
    const sAtm = document.getElementById('s_atm');
    const sDmg = document.getElementById('s_dmg');
    const sDiff = document.getElementById('s_diff');

    const applySettings = () => {
      SET.vol = Math.max(0, Math.min(1, parseFloat(sVol.value) / 100 || 0));
      SET.zoom = Math.max(0.7, Math.min(1.3, parseFloat(sZoom.value) / 100 || 1));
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
      el.addEventListener('change', applySettings);
    });

    document.getElementById('btnSettings').onclick = () => this.openSettings(false);
    document.getElementById('rs').onclick = () => this.closeSettings();
    document.getElementById('rt').onclick = () => {
      this.closeSettings();
      this.world.reset();
      this.state = 'PLAYING';
      this.updateHUD();
    };
    document.getElementById('qt').onclick = () => {
      this.closeSettings();
      this.showMenu();
    };
  }

  start(){
    Audio.init();
    Audio.setMute(!!SET.mute);
    this.state = 'PLAYING';
    this.world.reset();
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');
    document.getElementById('btnControls').setAttribute('aria-expanded', 'false');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('gameover').classList.add('hidden');
    document.getElementById('pm').classList.add('hidden');
    this.updateHUD();
  }

  showMenu(){
    this.state = 'MENU';
    this.world.toMenu();
    document.getElementById('gameover').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('menu').classList.remove('hidden');
    document.getElementById('controls').classList.add('hidden');
    document.getElementById('btnControls').setAttribute('aria-expanded', 'false');
    document.getElementById('pm').classList.add('hidden');
  }

  openSettings(inGame){
    const pm = document.getElementById('pm');
    pm.classList.remove('hidden');
    document.getElementById('rt').style.display = inGame ? '' : 'none';
    document.getElementById('qt').style.display = inGame ? '' : 'none';
    document.getElementById('rs').textContent = inGame ? 'Resume' : 'Back';
    this.world.paused = inGame;
    if (inGame) Audio.pause();
  }

  closeSettings(){
    const wasPaused = this.world.paused;
    document.getElementById('pm').classList.add('hidden');
    this.world.paused = false;
    if (wasPaused) Audio.resume();
  }

  togglePause(){
    if (this.world.paused) this.closeSettings();
    else this.openSettings(true);
  }

  loop(now){
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (!this.ready) {
      requestAnimationFrame(t => this.loop(t));
      return;
    }

    if (this.state === 'MENU'){
      this.menuTime += dt * 60;
      const drift = Math.sin(this.menuTime * 0.0012) * 50;
      this.menuCam.x = drift;
      this.menuCam.y = 40 + Math.cos(this.menuTime * 0.0008) * 20;
      this.renderer.drawAttractor(this.menuTime, this.menuCam);
    } else {
      this.world.update(Input, Audio);
      this.renderer.draw(this.world, Input);
      this.updateHUD();
    }

    // Capture edge state after this frame so events between frames are seen.
    Input.update();
    requestAnimationFrame(t => this.loop(t));
  }

  updateHUD(){
    const P = this.world.player;
    document.getElementById('barHp').style.width = Math.max(0, P.hp) / P.maxHp * 100 + '%';
    document.getElementById('barPo').style.width = Math.max(0, P.po) / 100 * 100 + '%';

    const el = document.getElementById('emblems');
    el.innerHTML = '';
    for (let i = 0; i < 6; i++){
      const b = document.createElement('div');
      b.className = 'emblem' + (i < P.em ? ' filled' : '');
      el.appendChild(b);
    }

    const res = document.getElementById('resurrect');
    res.innerHTML = '';
    for (let i = 0; i < 3; i++){
      const c = document.createElement('div');
      c.className = 'charge' + (i < P.rev ? ' lit' : '');
      res.appendChild(c);
    }

    const q = document.getElementById('abilityQ');
    q.className = 'ability' + (P.em >= 2 ? ' ready' : '');
    const waveEl = document.getElementById('wave');
    waveEl.textContent = `Wave ${Math.min(4, this.world.wave + 1)} of 4`;

    const boss = this.world.enemies.find(e => e.k === 'boss' && !e.dead);
    const bossDOM = document.getElementById('boss');
    if (boss){
      bossDOM.classList.remove('hidden');
      waveEl.style.display = 'none';
      document.getElementById('bossName').textContent = 'Matsuri, the Lantern Duelist';
      document.getElementById('barBossHp').style.width = Math.max(0, boss.hp) / boss.mhp * 100 + '%';
      document.getElementById('barBossPo').style.width = Math.max(0, boss.po) / 100 * 100 + '%';
      const pips = document.getElementById('bossPips');
      pips.innerHTML = '';
      for (let i = 0; i < 2; i++){
        const p = document.createElement('div');
        p.className = 'pip' + (i < boss.pips ? ' lit' : '');
        pips.appendChild(p);
      }
    } else {
      bossDOM.classList.add('hidden');
      waveEl.style.display = '';
    }

    if (this.world.state === 'GAMEOVER' || this.world.state === 'VICTORY'){
      const go = document.getElementById('gameover');
      go.classList.remove('hidden');
      document.getElementById('hud').classList.add('hidden');
      const title = document.getElementById('goTitle');
      const sub = document.getElementById('goSub');
      const hint = document.getElementById('goHint');
      if (this.world.state === 'VICTORY'){
        title.textContent = '勝';
        title.className = 'big win';
        sub.textContent = 'The Lantern Duelist is slain.';
      } else {
        title.textContent = '死';
        title.className = 'big';
        sub.textContent = 'You fell.';
      }
      hint.textContent = 'Press R to return to the menu.';

      const S = this.world.S;
      const total = Math.floor(S.t / 60);
      const mm = String(Math.floor(total / 60)).padStart(2, '0');
      const ss = String(total % 60).padStart(2, '0');
      const ac = S.swings ? Math.min(100, Math.round(S.hits / S.swings * 100)) : 0;
      document.getElementById('goStats').innerHTML =
        `<div><span>Time</span><b>${mm}:${ss}</b></div>` +
        `<div><span>Slain</span><b>${this.world.kills}</b></div>` +
        `<div><span>Deflects</span><b>${S.df} (${S.pf} perfect)</b></div>` +
        `<div><span>Deathblows</span><b>${S.db}</b></div>` +
        `<div><span>Counters</span><b>${S.cn}</b></div>` +
        `<div><span>Dodges</span><b>${S.dg}</b></div>` +
        `<div><span>Damage taken</span><b>${S.taken}</b></div>` +
        `<div><span>Accuracy</span><b>${ac}%</b></div>`;
    }
  }
}

// Boot
window.addEventListener('DOMContentLoaded', () => {
  window.__hm = new Game();
});
