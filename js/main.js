/**
 * Hollow Meridian — main entry.
 * Wires audio, input, assets, world simulation, renderer, tutorial/practice
 * modes, records/achievements, extended accessibility settings, and key remapping.
 */
import { Audio } from './audio.js';
import { Input, formatKey } from './input.js';
import { Assets } from './assets.js';
import { World, MAX_WAVES } from './world.js';
import { Renderer } from './render.js';
import {
  loadSettings,
  saveSettings,
  resetSettings,
  resetBindings,
  bindingGroup,
  canBind,
  SET
} from './settings.js';
import {
  ACHIEVEMENTS,
  loadUnlockedAchievements,
  loadRecords,
  isTutorialDone
} from './progression.js';

const HEART_SVG = (full) => `
  <svg class="heart ${full ? 'full' : 'empty'}" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      fill="${full ? '#d83a2c' : 'rgba(20, 14, 12, 0.7)'}"
      stroke="${full ? '#f5b96b' : '#7b6a58'}"
      stroke-width="1.6"/>
  </svg>
`;

const REMAP_ACTIONS = [
  ['up', 'Move Up'],
  ['down', 'Move Down'],
  ['left', 'Move Left'],
  ['right', 'Move Right'],
  ['dodge', 'Dodge / Counter'],
  ['hop', 'Sweep Hop'],
  ['shock', 'Shockwave'],
  ['strike', 'Strike'],
  ['guard', 'Guard / Deflect'],
  ['pause', 'Pause']
];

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

    this.state = 'MENU'; // MENU | PLAYING
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._lastRev = -1;
    this._lastEm = -1;
    this._lastWave = -1;
    this._lastPips = -1;
    this._lastEndShown = false;
    this._listeningAction = null;
    this.ready = false;

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', e => {
      const r = this.canvas.getBoundingClientRect();
      Input.handleMouseMove(r, e.clientX, e.clientY);
    });

    this.menuTime = 0;
    this.simulationFrames = 0;
    this.menuCam = { x: 40, y: 20, z: 1.08, ky: 0.66 };

    loadSettings();
    Audio.mute = !!SET.mute;
    Audio.onStatus = () => this.syncSoundLabels();
    this.bindUI();
    this.syncMenuBadges();
    this.syncKeybindLabels();

    window.addEventListener('keydown', e => {
      if (e.repeat || this._listeningAction) return;
      if (document.querySelector('dialog[open]') && e.code === 'Escape') return;
      const pauseCode = (SET.bindings && SET.bindings.pause) || 'Escape';
      if ((e.code === pauseCode || e.code === 'Escape' || e.code === 'KeyP') &&
          this.state === 'PLAYING' && this.world.state === 'PLAYING'){
        e.preventDefault();
        if (!this.world.paused) this.togglePause();
        else this.closeSettings();
      } else if (e.code === 'KeyR' && this.state === 'PLAYING' &&
          (this.world.state === 'GAMEOVER' || this.world.state === 'VICTORY')){
        this.showMenu();
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'PLAYING' && this.world.state === 'PLAYING' && !this.world.paused) {
        this.openSettings(true);
      }
    });

    this.boot();
  }

  async boot(){
    const loadPromise = this.assets.load();
    this.last = performance.now();
    requestAnimationFrame(t => this.loop(t));
    try {
      if (!await loadPromise) {
        console.warn('Game art failed to load:', this.assets.failedAssets);
        const status = document.getElementById('assetStatus');
        status.textContent = 'Some game art is unavailable. Reload to try again.';
        status.classList.remove('hidden');
      }
    } catch (error) {
      console.warn('Some sprite assets failed to load, using fallback figures:', error);
    }
    this.ready = true;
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
    const state = Audio.mute ? 'Muted'
      : SET.vol === 0 || (SET.musicVol === 0 && SET.sfxVol === 0) ? 'Volume at zero'
      : Audio.ctx?.state === 'running' ? 'On'
      : !(window.AudioContext || window.webkitAudioContext) ? 'Unavailable'
      : Audio.ctx ? 'Blocked — click to retry' : 'Click to enable';
    if (menuBtn) menuBtn.textContent = 'Sound: ' + state;
    if (hudBtn) {
      hudBtn.textContent = state === 'On' ? 'Sound' : state;
      hudBtn.setAttribute('aria-label', 'Sound: ' + state);
    }
    document.getElementById('audioStatus').textContent = state;
  }

  syncMenuBadges(){
    const tutBadge = document.getElementById('tutBadge');
    if (tutBadge) tutBadge.classList.toggle('hidden', !isTutorialDone());
  }

  syncKeybindLabels(){
    const b = SET.bindings || {};
    const mv = `${formatKey(b.up)}${formatKey(b.left)}${formatKey(b.down)}${formatKey(b.right)}`;
    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setText('kbdMove', mv);
    setText('kbdDodge', formatKey(b.dodge));
    setText('kbdHop', formatKey(b.hop));
    setText('kbdShock', formatKey(b.shock));
    setText('abKeyQ', formatKey(b.shock));
    setText('kbdStrike', 'LMB / ' + formatKey(b.strike));
    setText('kbdGuard', 'RMB / ' + formatKey(b.guard));
    document.getElementById('btnPauseHud').title = 'Pause (' + formatKey(b.pause) + ')';
  }

  renderRemapGrid(){
    const grid = document.getElementById('remapGrid');
    if (!grid) return;
    const focusedAction = this._listeningAction || grid.querySelector(':focus')?.dataset.action;
    grid.innerHTML = '';
    REMAP_ACTIONS.forEach(([action, label]) => {
      const row = document.createElement('div');
      row.className = 'remap-row';
      const lbl = document.createElement('span');
      lbl.textContent = label;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.action = action;
      btn.className = 'remap-btn' + (this._listeningAction === action ? ' listening' : '');
      btn.textContent = this._listeningAction === action ? 'Press key...' : formatKey(SET.bindings[action]);
      btn.setAttribute('aria-label', label + ': ' + btn.textContent);
      btn.onclick = () => {
        this._listeningAction = action;
        this.renderRemapGrid();
        Input.captureNextKey(code => {
          this._listeningAction = null;
          if (code) {
            const hint = document.getElementById('remapHint');
            const conflict = REMAP_ACTIONS.find(([other]) =>
              other !== action && bindingGroup(SET.bindings[other]) === bindingGroup(code));
            if (!canBind(action, code) || (conflict && !canBind(conflict[0], SET.bindings[action]))) {
              hint.textContent = 'That key is reserved. Choose another key.';
            } else if (!conflict || window.confirm(`${formatKey(code)} is assigned to ${conflict[1]}. Swap these two bindings?`)) {
              if (conflict) SET.bindings[conflict[0]] = SET.bindings[action];
              SET.bindings[action] = code;
              saveSettings();
              this.syncKeybindLabels();
              hint.textContent = label + ' is now ' + formatKey(code) + '.';
              Audio.uiClick();
            }
          }
          this.renderRemapGrid();
        });
      };
      row.appendChild(lbl);
      row.appendChild(btn);
      grid.appendChild(row);
      if (focusedAction === action) btn.focus();
    });
  }

  syncSettingsInputs(){
    const moveSpeed = document.getElementById('s_moveSpeed');
    moveSpeed.value = Math.round(SET.moveSpeed * 100);
    moveSpeed.setAttribute('aria-valuetext', moveSpeed.value + '%');
    document.getElementById('moveSpeedVal').textContent = moveSpeed.value + '%';
    document.getElementById('s_vol').value = Math.round(SET.vol * 100);
    document.getElementById('s_music').value = Math.round(SET.musicVol * 100);
    document.getElementById('s_sfx').value = Math.round(SET.sfxVol * 100);
    document.getElementById('s_zoom').value = Math.round(SET.zoom * 100);
    document.getElementById('s_particles').value = Math.round(SET.particles * 100);
    document.getElementById('s_shake').value = String(SET.shake);
    document.getElementById('s_atm').value = String(SET.atm);
    document.getElementById('s_dmg').value = String(SET.dmg);
    document.getElementById('s_redMotion').value = String(SET.reducedMotion);
    document.getElementById('s_redFlash').value = String(SET.reducedFlash);
    document.getElementById('s_diff').value = String(SET.diff);
    document.getElementById('volVal').textContent = Math.round(SET.vol * 100) + '%';
    document.getElementById('musicVal').textContent = Math.round(SET.musicVol * 100) + '%';
    document.getElementById('sfxVal').textContent = Math.round(SET.sfxVol * 100) + '%';
    document.getElementById('zoomVal').textContent = Math.round(SET.zoom * 100) + '%';
    document.getElementById('partVal').textContent = Math.round(SET.particles * 100) + '%';
    this.renderRemapGrid();
    this.syncKeybindLabels();
  }

  openRecords(){
    const rec = loadRecords();
    const unlocked = new Set(loadUnlockedAchievements());
    document.getElementById('recBestScore').textContent = (rec.bestScore || 0).toLocaleString();
    document.getElementById('recBestGrade').textContent = rec.bestGrade || '—';
    document.getElementById('recWins').textContent = `${rec.victories || 0} / ${rec.totalRuns || 0}`;
    document.getElementById('recBestStreak').textContent = `${rec.bestStreak || 0}×`;
    document.getElementById('recPerfStreak').textContent = String(rec.bestPerfectStreak || 0);
    document.getElementById('recKills').textContent = String(rec.totalKills || 0);

    const grid = document.getElementById('achGrid');
    grid.innerHTML = '';
    ACHIEVEMENTS.forEach(a => {
      const card = document.createElement('div');
      card.className = 'ach-card' + (unlocked.has(a.id) ? ' unlocked' : '');
      const title = document.createElement('strong');
      title.textContent = (unlocked.has(a.id) ? '★ ' : '☆ ') + a.title;
      const desc = document.createElement('span');
      desc.textContent = a.desc;
      card.appendChild(title);
      card.appendChild(desc);
      grid.appendChild(card);
    });
    const modal = document.getElementById('recordsModal');
    modal.classList.remove('hidden');
    modal.showModal();
  }

  bindUI(){
    document.getElementById('btnStart').onclick = () => this.start('standard');
    document.getElementById('btnTutorial').onclick = () => this.start('tutorial');
    document.getElementById('btnPractice').onclick = () => {
      const sel = document.getElementById('pracEnemy');
      this.start('practice', sel ? sel.value : 'foot');
    };
    document.getElementById('btnRecords').onclick = () => this.openRecords();
    const records = document.getElementById('recordsModal');
    document.getElementById('btnCloseRecords').onclick = () => records.close();
    records.addEventListener('close', () => records.classList.add('hidden'));
    document.getElementById('pm').addEventListener('cancel', event => {
      event.preventDefault();
      this.closeSettings();
    });
    document.getElementById('btnControls').onclick = () => {
      document.getElementById('controls').classList.toggle('hidden');
    };

    const toggleMute = async () => {
      if (!Audio.mute && Audio.ctx?.state === 'running' &&
          (SET.vol === 0 || (SET.musicVol === 0 && SET.sfxVol === 0))) {
        this.openSettings(this.state === 'PLAYING');
        return;
      }
      Audio.setMute(!Audio.mute && Audio.ctx?.state === 'running');
      saveSettings();
      this.syncSoundLabels();
      if (!Audio.mute) await Audio.init();
    };
    document.getElementById('btnSound').onclick = toggleMute;
    document.getElementById('btnSoundHud').onclick = toggleMute;
    document.getElementById('btnPauseHud').onclick = () => this.togglePause();
    for (const button of document.querySelectorAll('#touchControls [data-action]')) {
      button.addEventListener('pointerdown', event => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        Input.setTouchAction(button.dataset.action, true);
      });
      button.addEventListener('lostpointercapture', () => Input.setTouchAction(button.dataset.action, false));
    }
    this.canvas.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch') return;
      event.preventDefault();
      Input.handleMouseMove(this.canvas.getBoundingClientRect(), event.clientX, event.clientY);
    });
    document.getElementById('btnTestSound').onclick = async () => {
      if (Audio.mute) {
        Audio.setMute(false);
        saveSettings();
      }
      if (await Audio.init()) Audio.testSound();
      this.syncSoundLabels();
    };

    document.getElementById('abilityQ').onclick = () => {
      this.world.triggerShockwave(Audio);
    };

    // Tutorial & Practice controls
    document.getElementById('btnSkipTut').onclick = () => {
      this.world.tutorial.skip();
      this.showMenu();
    };
    document.getElementById('pracEnemy').onchange = (e) => {
      if (this.world.mode === 'practice') {
        this.world.spawnPracticeEnemy(e.target.value);
      }
    };
    document.getElementById('btnPracReset').onclick = () => {
      if (this.world.mode === 'practice') {
        this.world.spawnPracticeEnemy(document.getElementById('pracEnemy').value);
      }
    };
    document.getElementById('btnPracExit').onclick = () => this.showMenu();

    document.getElementById('btnPlayAgain').onclick = () => this.start('standard');
    document.getElementById('btnRestart').onclick = () => this.showMenu();

    // Settings panel
    const moveSpeed = document.getElementById('s_moveSpeed');
    moveSpeed.addEventListener('input', () => {
      SET.moveSpeed = Number(moveSpeed.value) / 100;
      moveSpeed.setAttribute('aria-valuetext', moveSpeed.value + '%');
      document.getElementById('moveSpeedVal').textContent = moveSpeed.value + '%';
      saveSettings();
    });
    const ids = ['s_vol', 's_music', 's_sfx', 's_zoom', 's_particles', 's_shake', 's_atm', 's_dmg', 's_redMotion', 's_redFlash', 's_diff'];
    const applySettings = () => {
      SET.vol = parseFloat(document.getElementById('s_vol').value) / 100;
      SET.musicVol = parseFloat(document.getElementById('s_music').value) / 100;
      SET.sfxVol = parseFloat(document.getElementById('s_sfx').value) / 100;
      SET.zoom = parseFloat(document.getElementById('s_zoom').value) / 100;
      SET.particles = parseFloat(document.getElementById('s_particles').value) / 100;
      SET.shake = Number(document.getElementById('s_shake').value);
      SET.atm = Number(document.getElementById('s_atm').value);
      SET.dmg = Number(document.getElementById('s_dmg').value);
      SET.reducedMotion = Number(document.getElementById('s_redMotion').value);
      SET.reducedFlash = Number(document.getElementById('s_redFlash').value);
      SET.diff = Number(document.getElementById('s_diff').value);

      document.getElementById('volVal').textContent = Math.round(SET.vol * 100) + '%';
      document.getElementById('musicVal').textContent = Math.round(SET.musicVol * 100) + '%';
      document.getElementById('sfxVal').textContent = Math.round(SET.sfxVol * 100) + '%';
      document.getElementById('zoomVal').textContent = Math.round(SET.zoom * 100) + '%';
      document.getElementById('partVal').textContent = Math.round(SET.particles * 100) + '%';
      Audio.syncGains();
      this.syncSoundLabels();
      saveSettings();
    };
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', applySettings);
    });

    document.getElementById('btnFullscreen').onclick = () => {
      const doc = document;
      if (!doc.fullscreenElement && doc.documentElement.requestFullscreen) {
        doc.documentElement.requestFullscreen().catch(() => {});
      } else if (doc.fullscreenElement && doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      }
    };
    document.getElementById('btnResetKeys').onclick = () => {
      this._listeningAction = null;
      Input.cancelCapture();
      resetBindings();
      this.renderRemapGrid();
      this.syncKeybindLabels();
    };
    document.getElementById('btnResetSettings').onclick = () => {
      this._listeningAction = null;
      Input.cancelCapture();
      resetSettings();
      this.syncSettingsInputs();
      Audio.syncGains();
      Audio.syncScene();
      this.syncSoundLabels();
    };

    this.syncSettingsInputs();
    this.syncSoundLabels();

    document.getElementById('btnSettings').onclick = () => this.openSettings(false);
    document.getElementById('rs').onclick = () => this.closeSettings();
    document.getElementById('rt').onclick = () => {
      const mode = this.world.mode;
      const pk = this.world.practiceKind;
      this.closeSettings();
      this.start(mode, pk);
    };
    document.getElementById('qt').onclick = () => { this.closeSettings(); this.showMenu(); };
  }

  start(mode = 'standard', practiceKind = 'foot'){
    Input.clearAll();
    Audio.setScene('game');
    this.state = 'PLAYING';
    this.world.reset(mode, practiceKind);
    this._lastRev = -1;
    this._lastEm = -1;
    this._lastWave = -1;
    this._lastPips = -1;
    this._lastEndShown = false;
    Audio.setBossIntensity(false);
    Audio.init().then(running => {
      if (running && Audio.scene === 'game') Audio.waveStart();
    });
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');
    document.getElementById('recordsModal').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('gameover').classList.add('hidden');
    document.getElementById('tutorialCard').classList.toggle('hidden', mode !== 'tutorial');
    if (mode === 'tutorial') document.getElementById('btnSkipTut').textContent = 'Skip Tutorial';
    document.getElementById('practiceBar').classList.toggle('hidden', mode !== 'practice');
    this.canvas.focus();
    this.updateHUD();
  }

  showMenu(){
    this.state = 'MENU';
    this.world.state = 'MENU';
    this.world.tutorial.stop();
    Audio.setScene('menu');
    this._listeningAction = null;
    Input.cancelCapture();
    Audio.setBossIntensity(false);
    document.getElementById('gameover').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('recordsModal').close();
    document.getElementById('menu').classList.remove('hidden');
    document.getElementById('controls').classList.add('hidden');
    this.closeSettings();
    document.getElementById('tutorialCard').classList.add('hidden');
    document.getElementById('practiceBar').classList.add('hidden');
    this.world.player.reset();
    this.world.enemies = [];
    this.world.hazards = [];
    this.world.particles = [];
    this.world.paused = false;
    this.syncMenuBadges();
    document.getElementById('btnStart').focus();
  }

  openSettings(inGame){
    const pm = document.getElementById('pm');
    if (pm.open) return;
    pm.classList.remove('hidden');
    this.syncSettingsInputs();
    document.getElementById('rt').style.display = inGame ? '' : 'none';
    document.getElementById('qt').style.display = inGame ? '' : 'none';
    document.getElementById('rs').textContent = inGame ? 'Resume' : 'Back';
    this.world.paused = inGame;
    Input.clearAll();
    if (inGame) {
      Audio.setScene('paused');
      Audio.pauseCue(true);
    }
    pm.showModal();
  }

  closeSettings(){
    this._listeningAction = null;
    Input.cancelCapture();
    const pm = document.getElementById('pm');
    if (pm.open) pm.close();
    pm.classList.add('hidden');
    Input.clearAll();
    if (this.world.paused && this.state === 'PLAYING') {
      Audio.setScene(this.world.state === 'PLAYING' ? 'game' : 'end');
      if (!Audio.mute) {
        if (Audio.ctx?.state === 'running') Audio.pauseCue(false);
        else Audio.init().then(running => {
          if (running && Audio.scene === 'game') Audio.pauseCue(false);
        });
      }
    }
    this.world.paused = false;
  }

  togglePause(){
    if (this.world.paused) this.closeSettings();
    else this.openSettings(true);
  }

  loop(now){
    const elapsed = Math.max(0, (now - this.last) / 1000);
    this.last = now;

    if (this.state === 'MENU') {
      this.menuTime += Math.min(elapsed, 0.05) * 60;
      this.menuCam.x = 40 + Math.sin(this.menuTime * 0.008) * 32;
      this.menuCam.y = 20 + Math.cos(this.menuTime * 0.006) * 16;
      this.renderer.drawAttractor(this.menuTime, this.menuCam);
      Input.update();
    } else {
      Input.pollGamepad();
      if (Input.virtualPresses.has('pause') && this.world.state === 'PLAYING') {
        this.togglePause();
        Input.virtualPresses.delete('pause');
      }
      // shortcut: cap catch-up at nine steps after a long stall, revisit with slow-device profiling.
      this.simulationFrames += Math.min(elapsed, 0.15) * 60;
      // Allow for rounding at the boundary of a fixed simulation step.
      if (this.simulationFrames >= 1 - 1e-9) {
        do {
          if (this.world.update(Input, Audio) !== false) Input.update();
          this.simulationFrames -= 1;
        } while (this.simulationFrames >= 1 - 1e-9);
        this.renderer.draw(this.world);
        this.updateHUD();
      }
    }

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

    // Lives rendered as crisp SVG hearts
    if (P.rev !== this._lastRev) {
      const res = document.getElementById('resurrect');
      let html = '';
      for (let i = 0; i < 3; i++) html += HEART_SVG(i < P.rev);
      res.innerHTML = html;
      document.getElementById('livesCount').textContent = `${P.rev}/3`;
      if (this._lastRev !== -1 && !SET.reducedMotion) {
        const idx = Math.max(0, Math.min(2, P.rev > this._lastRev ? P.rev - 1 : P.rev));
        const heart = res.children[idx];
        if (heart) {
          heart.classList.add('pulse');
          setTimeout(() => heart.classList.remove('pulse'), 220);
        }
      }
      this._lastRev = P.rev;
    }

    // Spirit emblems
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
    const kicker = document.getElementById('scoreKicker');
    kicker.textContent = W.mode === 'tutorial' ? 'Training' : (W.mode === 'practice' ? 'Practice' : 'Score');
    document.getElementById('scoreVal').textContent = padScore(W.score || 0);
    document.getElementById('bestVal').textContent = padScore(W.bestScore || 0);
    const waveDisplay = Math.min(MAX_WAVES, W.wave + 1);
    document.getElementById('wave').textContent = W.mode === 'tutorial'
      ? `Lesson ${Math.min(9, W.tutorial.stepIdx + 1)} / 9`
      : (W.mode === 'practice' ? 'Dojo Sparring' : `Wave ${waveDisplay} / ${MAX_WAVES}`);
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

    // Boss bar + music intensity sync
    const boss = W.enemies.find(e => e.k === 'boss' && !e.dead);
    const bossDOM = document.getElementById('boss');
    Audio.setBossIntensity(!!boss);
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

    // Score toast
    const toast = document.getElementById('scoreToast');
    toast.classList.toggle('boss-active', !!boss);
    if (W.lastScoreT > 0 && W.lastScoreGain > 0 && W.state === 'PLAYING' && W.mode === 'standard') {
      toast.classList.remove('hidden');
      document.getElementById('toastPts').textContent = `+${W.lastScoreGain}`;
      document.getElementById('toastLabel').textContent = W.lastScoreLabel || '';
      document.getElementById('toastChain').textContent = W.combo >= 3 ? `${W.combo}× chain` : '';
    } else {
      toast.classList.add('hidden');
    }

    // Live tutorial prompt update
    if (W.mode === 'tutorial') {
      const card = document.getElementById('tutorialCard');
      const cur = W.tutorial.current();
      if (cur) {
        card.classList.remove('hidden');
        document.getElementById('tutStepNum').textContent = `Lesson ${cur.index} / 9`;
        document.getElementById('tutTitle').textContent = cur.title;
        document.getElementById('tutPrompt').textContent = cur.prompt.replace(/\{(\w+)\}/g, (_, action) => {
          if (action === 'move') return document.getElementById('kbdMove').textContent;
          if (action === 'strike') return document.getElementById('kbdStrike').textContent;
          if (action === 'guard') return document.getElementById('kbdGuard').textContent;
          return formatKey(SET.bindings[action]);
        });
        document.getElementById('tutGoal').textContent = W.tutorial.goalText();
      } else if (W.tutorial.done) {
        document.getElementById('tutStepNum').textContent = 'Complete';
        document.getElementById('tutTitle').textContent = 'Ready for the Hunt';
        document.getElementById('tutPrompt').textContent = 'All 9 combat lessons mastered. Progress has been saved.';
        document.getElementById('tutGoal').textContent = 'Select Finish to return to the title screen';
        document.getElementById('btnSkipTut').textContent = 'Finish';
      }
    }

    // Live achievement toast
    const achEl = document.getElementById('achToast');
    if (W.achToast && W.achToastT > 0) {
      achEl.classList.remove('hidden');
      document.getElementById('achToastTitle').textContent = W.achToast.title;
      document.getElementById('achToastDesc').textContent = W.achToast.desc;
    } else {
      achEl.classList.add('hidden');
    }

    // Game over / Victory modal (populate once per run end)
    if ((W.state === 'GAMEOVER' || W.state === 'VICTORY') && !this._lastEndShown) {
      this._lastEndShown = true;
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

      const gradeInfo = (W.lastRunResult && W.lastRunResult.gradeInfo) || { grade: 'D', rating: 0 };
      document.getElementById('endGrade').textContent = gradeInfo.grade;
      document.getElementById('endRating').textContent = `${gradeInfo.rating}/100`;
      document.getElementById('endScore').textContent = (W.score || 0).toLocaleString();
      document.getElementById('endBest').textContent = (W.bestScore || 0).toLocaleString();
      document.getElementById('endNewBest').classList.toggle('hidden', !W.isNewBest || !(W.score > 0));
      document.getElementById('endTime').textContent = fmtTime(W.S.t);
      document.getElementById('endWave').textContent = `${Math.min(MAX_WAVES, W.wave + 1)}/${MAX_WAVES}`;
      document.getElementById('endKills').textContent = W.kills;
      document.getElementById('endDeflects').textContent = W.S.df;
      document.getElementById('endPerfect').textContent = W.S.pf;
      document.getElementById('endDeathblows').textContent = W.S.db;
      document.getElementById('endCounters').textContent = W.S.cn;
      document.getElementById('endDamage').textContent = W.S.taken;
      document.getElementById('endStreak').textContent = `${W.bestCombo || 0}×`;
      const acc = W.S.swings ? Math.round((W.S.hits / W.S.swings) * 100) : 0;
      document.getElementById('endAcc').textContent = `${acc}%`;

      const newly = (W.lastRunResult && W.lastRunResult.newAchievements) || [];
      const wrap = document.getElementById('endAchWrap');
      const list = document.getElementById('endAchList');
      list.innerHTML = '';
      if (newly.length) {
        wrap.classList.remove('hidden');
        newly.forEach(a => {
          const span = document.createElement('span');
          span.className = 'end-ach-item';
          span.textContent = `★ ${a.title}`;
          list.appendChild(span);
        });
      } else {
        wrap.classList.add('hidden');
      }
      hint.textContent = 'Press R to return to the menu.';
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__hm = new Game();
});
