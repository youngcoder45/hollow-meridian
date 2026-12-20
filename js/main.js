/**
 * Hollow Meridian &mdash; main entry.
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
    
    // Load all assets before starting the game
    this.loadAndStart();
  }

  async loadAndStart(){
    try {
      await this.assets.loadSprites();
      console.log('All assets loaded successfully');
      await this.renderer.loadSpriteAssets();
      this.state = 'MENU';
      this.bindUI();
      this.last = performance.now();
      requestAnimationFrame(t => this.loop(t));
    } catch (error) {
      console.warn('Failed to load all assets, using procedural fallback:', error);
      this.state = 'MENU';
      this.bindUI();
      this.last = performance.now();
      requestAnimationFrame(t => this.loop(t));
    }
  }

    this.state = 'MENU'; // MENU | PLAYING | (world handles GAMEOVER / VICTORY)
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      Input.handleMouseMove(r, e.clientX, e.clientY);
    });
    this.canvas.addEventListener('mousedown', e => Input.handleMouseBtn(e.button, true));
    this.canvas.addEventListener('mouseup', e => Input.handleMouseBtn(e.button, false));

    this.menuTime = 0;
    this.menuCam = { x: 0, y: 40, z: 1.25, ky: 0.62 };

    loadSettings();
    this.bindUI();

    // global pause toggle (only during active play)
    window.addEventListener('keydown', e => {
      if ((e.code === 'Escape' || e.code === 'KeyP') && this.state === 'PLAYING' &&
          this.world.state === 'PLAYING'){
        if (!this.world.paused) this.togglePause();
        else this.closeSettings();
      }
    });

    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
  }

  resize(){
    const r = this.canvas.getBoundingClientRect();
    this.w = r.width || window.innerWidth;
    this.h = r.height || window.innerHeight;
    this.renderer.resize(this.w, this.h, this.dpr);
    this.world.w = this.w;
    this.world.h = this.h;
  }

  bindUI(){
    document.getElementById('btnStart').onclick = () => this.start();
    document.getElementById('btnControls').onclick = () => {
      const c = document.getElementById('controls');
      c.classList.toggle('hidden');
    };
    const snd = document.getElementById('btnSound');
    snd.onclick = () => {
      Audio.setMute(!Audio.mute);
      snd.textContent = 'Sound: ' + (Audio.mute ? 'Off' : 'On');
    };
    document.getElementById('btnRestart').onclick = () => this.showMenu();

    // Settings panel (DOM overlay)
    const pm = document.getElementById('pm');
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
      if (Audio.master) Audio.master.gain.value = Audio.mute ? 0 : SET.vol;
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

    document.getElementById('btnSettings').onclick = () => this.openSettings(false);
    document.getElementById('rs').onclick = () => this.closeSettings();
    document.getElementById('rt').onclick = () => { this.closeSettings(); this.world.reset(); };
    document.getElementById('qt').onclick = () => { this.closeSettings(); this.showMenu(); };
  }

  start(){
    Audio.init();
    this.state = 'PLAYING';
    this.world.reset();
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
    const dt = (now - this.last) / 1000;
    this.last = now;
    Input.update();

    if (this.state === 'MENU'){
      this.menuTime += dt * 60;
      const drift = Math.sin(this.menuTime * 0.0012) * 50;
      this.menuCam.x = drift;
      this.menuCam.y = 40 + Math.cos(this.menuTime * 0.0008) * 20;
      this.renderer.drawAttractor(this.menuTime, this.menuCam);
    } else if (this.world.state === 'PLAYING'){
      this.world.update(Input, Audio);
      this.renderer.draw(this.world, Input);
      this.updateHUD();
    } else {
      this.renderer.draw(this.world, Input);
      this.updateHUD();
    }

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
    document.getElementById('wave').textContent = `Wave ${this.world.wave} of 4`;

    const boss = this.world.enemies.find(e => e.k === 'boss' && !e.dead);
    const bossDOM = document.getElementById('boss');
    if (boss){
      bossDOM.classList.remove('hidden');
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
    }
  }
}

// Boot
window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
