/**
 * Hollow Meridian — procedural audio.
 * Synthesises SFX, ambient wind/drone, and a sparse Japanese pentatonic
 * combat music loop with separate Master, Music, and SFX gain buses.
 */
import { SET } from './settings.js';

// Japanese In-sen scale frequencies (D3, Eb3, G3, A3, C4, D4, Eb4, G4)
const SCALE = [146.83, 155.56, 196.0, 220.0, 261.63, 293.66, 311.13, 392.0];
const MELODY_PATTERN = [0, -1, 3, -1, 2, 1, 0, -1, 4, -1, 3, 2, 5, -1, 3, -1];
const BOSS_PATTERN   = [0, 3, 2, 1, 0, 5, 4, 3, 2, 3, 5, 6, 5, 3, 2, 1];

export const Audio = {
  ctx: null,
  master: null,
  sfxGain: null,
  musicGain: null,
  mute: false,
  noiseBuf: null,
  drone: null,
  wind: null,
  _musicTimer: null,
  _musicStep: 0,
  _bossIntensity: false,
  scene: 'menu',
  onStatus: null,

  async init(){
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new Ctx();
        try {
          this.master = this.ctx.createGain();
          this.sfxGain = this.ctx.createGain();
          this.musicGain = this.ctx.createGain();
          this.sfxGain.connect(this.master);
          this.musicGain.connect(this.master);
          this.master.connect(this.ctx.destination);
          this.makeNoise();
        } catch (error) {
          this.ctx.close().catch(() => {});
          this.ctx = null;
          throw error;
        }
        this.ctx.addEventListener('statechange', () => {
          this.syncScene();
          this.onStatus?.();
        });
      }
      this.syncGains();
      if (this.ctx.state !== 'running') await this.ctx.resume();
    } catch (error) {
      console.warn('Could not start game audio:', error);
    }
    this.syncScene();
    this.onStatus?.();
    return this.ctx?.state === 'running';
  },

  syncGains(){
    this.mute = SET.mute;
    if (!this.ctx) return;
    const m = this.mute ? 0 : SET.vol;
    if (this.master) this.master.gain.value = m;
    if (this.sfxGain) this.sfxGain.gain.value = SET.sfxVol;
    if (this.musicGain) this.musicGain.gain.value = SET.musicVol;
  },

  setMute(m){
    this.mute = !!m;
    SET.mute = this.mute;
    this.syncGains();
    this.syncScene();
  },

  setScene(scene){
    this.scene = scene;
    this.syncScene();
  },

  syncScene(){
    const active = !this.mute && this.ctx?.state === 'running';
    if (active && (this.scene === 'game' || this.scene === 'menu')) this.startAmbience();
    else this.stopAmbience();
    if (active && this.scene === 'game') this.startMusic();
    else this.stopMusic();
  },

  setVolume(v){
    SET.vol = Math.max(0, Math.min(1, v));
    this.syncGains();
  },

  setMusicVolume(v){
    SET.musicVol = Math.max(0, Math.min(1, v));
    this.syncGains();
  },

  setSfxVolume(v){
    SET.sfxVol = Math.max(0, Math.min(1, v));
    this.syncGains();
  },

  setBossIntensity(on){
    this._bossIntensity = !!on;
  },

  makeNoise(){
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, sr);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },

  tone(freq, time = 0, dur = 0.1, type = 'sine', vol = 0.06, freq2 = null, pan = 0, bus = 'sfx'){
    if (!this.ctx || this.mute) return;
    try {
      const target = bus === 'music' ? this.musicGain : this.sfxGain;
      const n = this.ctx.currentTime + Math.max(0, time);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, n);
      if (freq2) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), n + dur);
      g.gain.setValueAtTime(vol, n);
      g.gain.exponentialRampToValueAtTime(0.001, n + dur + 0.05);
      if (pan && this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        o.connect(p);
        p.connect(g);
      } else {
        o.connect(g);
      }
      g.connect(target || this.master);
      o.start(n);
      o.stop(n + dur + 0.08);
    } catch (e) { /* ignore audio errors */ }
  },

  noise(time = 0, dur = 0.1, freq = 800, vol = 0.08, type = 'lowpass', bus = 'sfx'){
    if (!this.ctx || this.mute || !this.noiseBuf) return;
    try {
      const target = bus === 'music' ? this.musicGain : this.sfxGain;
      const n = this.ctx.currentTime + Math.max(0, time);
      const s = this.ctx.createBufferSource();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      s.buffer = this.noiseBuf;
      f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, n);
      g.gain.exponentialRampToValueAtTime(0.001, n + dur + 0.05);
      s.connect(f); f.connect(g); g.connect(target || this.master);
      s.start(n); s.stop(n + dur + 0.08);
    } catch (e) { /* ignore audio errors */ }
  },

  // ---------- SFX ----------
  swing(){
    this.tone(1500, 0, 0.06, 'triangle', 0.072, 780);
    this.noise(0, 0.07, 3200, 0.050, 'highpass');
  },
  hit(){
    this.tone(150, 0, 0.14, 'sine', 0.12, 70);
    this.noise(0, 0.09, 1200, 0.07, 'lowpass');
    this.tone(920, 0, 0.05, 'square', 0.032, 420);
  },
  hurt(){
    this.tone(110, 0, 0.2, 'sawtooth', 0.09, 55);
    this.noise(0, 0.16, 700, 0.08, 'lowpass');
  },
  block(){
    this.tone(390, 0, 0.13, 'square', 0.042, 195);
    this.noise(0, 0.08, 1600, 0.048, 'bandpass');
  },
  clash(){
    this.tone(720, 0, 0.11, 'triangle', 0.055, 1380);
    this.noise(0, 0.06, 2600, 0.032, 'highpass');
  },
  deflect(){
    this.tone(1850, 0, 0.22, 'sine', 0.06, 2900);
    this.noise(0, 0.09, 5200, 0.045, 'highpass');
  },
  perfect(){
    this.tone(2480, 0, 0.32, 'sine', 0.082, 5120);
    this.tone(3720, 0.06, 0.28, 'sine', 0.05);
    this.tone(1240, 0, 0.18, 'triangle', 0.04, 1860);
    this.noise(0, 0.14, 6200, 0.042, 'highpass');
  },
  deny(){
    this.tone(210, 0, 0.09, 'sawtooth', 0.035, 140);
  },
  uiClick(){
    this.tone(680, 0, 0.04, 'triangle', 0.025, 880);
  },
  tutorialChime(){
    this.tone(523, 0, 0.18, 'sine', 0.05);
    this.tone(659, 0.08, 0.22, 'sine', 0.05);
    this.tone(784, 0.16, 0.3, 'sine', 0.055);
  },
  achievement(){
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.075, 0.36, 'sine', 0.05));
  },
  danger(at, pan = 0){
    if (at === 'thr') {
      this.tone(1400, 0, 0.14, 'triangle', 0.052, 2100, pan);
      this.tone(2100, 0.14, 0.16, 'sine', 0.062, 2600, pan);
    } else if (at === 'swp') {
      this.tone(330, 0, 0.2, 'sine', 0.078, 220, pan);
      this.tone(165, 0.18, 0.24, 'triangle', 0.062, 110, pan);
    } else if (at === 'grab') {
      this.tone(310, 0, 0.3, 'sawtooth', 0.038, 290, pan);
      this.tone(466, 0.05, 0.3, 'sawtooth', 0.032, 420, pan);
    } else {
      this.noise(0, 0.09, 900, 0.04, 'bandpass');
      this.tone(240, 0, 0.08, 'sine', 0.025, 180, pan);
    }
  },
  dodge(){ this.tone(700, 0, 0.06, 'triangle', 0.035, 1150); this.noise(0, 0.07, 1800, 0.03, 'bandpass'); },
  footstep(){ this.noise(0, 0.06, 650, 0.042, 'lowpass'); },
  enemyDeath(){ this.tone(145, 0, 0.18, 'triangle', 0.085, 52); this.noise(0.03, 0.13, 420, 0.055); },
  fireIgnite(){ this.noise(0, 0.23, 1150, 0.08, 'bandpass'); },
  fireBurn(){ this.noise(0, 0.16, 1850, 0.07, 'bandpass'); },
  pauseCue(paused){ this.tone(paused ? 480 : 350, 0, 0.12, 'triangle', 0.10, paused ? 350 : 480); },
  testSound(){ this.tone(540, 0, 0.35, 'triangle', 0.24, 690, 0, SET.sfxVol > 0 ? 'sfx' : 'music'); },
  hop(){ this.tone(480, 0, 0.08, 'triangle', 0.05, 860); },
  hopLand(){ this.tone(150, 0, 0.08, 'sine', 0.05, 90); this.noise(0, 0.06, 500, 0.035, 'lowpass'); },
  shock(){ this.tone(90, 0, 0.4, 'sawtooth', 0.1, 44); this.noise(0, 0.3, 500, 0.1, 'lowpass'); },
  deathblow(){
    this.tone(180, 0, 0.5, 'sawtooth', 0.11, 56);
    this.noise(0, 0.4, 2600, 0.075, 'highpass');
    this.noise(0, 0.52, 320, 0.095, 'lowpass');
  },
  bossFall(){
    this.tone(82, 0, 0.9, 'sawtooth', 0.12, 36);
    this.tone(220, 0.1, 0.65, 'sine', 0.06, 110);
    this.noise(0, 0.75, 420, 0.09, 'lowpass');
  },
  revive(){
    [392, 523, 659, 880].forEach((f, i) => this.tone(f, i * 0.07, 0.35, 'sine', 0.055));
    this.noise(0, 0.5, 5000, 0.02, 'highpass');
  },
  postureBreak(){ this.tone(150, 0, 0.5, 'sawtooth', 0.095, 65); this.noise(0, 0.3, 900, 0.07, 'lowpass'); },
  emblem(){ this.tone(1700, 0, 0.12, 'sine', 0.04, 2600); },
  waveStart(){
    this.tone(72, 0, 0.7, 'sine', 0.2, 42);
    this.tone(144, 0, 0.4, 'triangle', 0.07, 100);
    this.noise(0, 0.3, 260, 0.08, 'lowpass');
  },
  bossAppear(){
    this.tone(110, 0, 0.9, 'sawtooth', 0.09, 180);
    this.tone(55, 0, 1.0, 'sine', 0.14, 40);
    this.noise(0, 0.8, 180, 0.09, 'lowpass');
  },
  victory(){
    [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, i * 0.11, 0.6, 'sine', 0.06));
    this.noise(0, 0.8, 5000, 0.025, 'highpass');
  },
  death(){
    this.tone(140, 0, 0.9, 'sawtooth', 0.1, 48);
    this.tone(70, 0, 1.1, 'sine', 0.15, 36);
    this.noise(0, 0.7, 260, 0.09, 'lowpass');
  },

  // ---------- procedural combat music bed ----------
  startMusic(){
    if (!this.ctx || this._musicTimer || this.mute) return;
    this._musicStep = 0;
    this._musicTimer = setInterval(() => {
      if (!this.ctx || this.mute || this.ctx.state !== 'running') return;
      if (SET.musicVol <= 0.01) return;
      const boss = this._bossIntensity;
      const pat = boss ? BOSS_PATTERN : MELODY_PATTERN;
      const step = this._musicStep % pat.length;
      const idx = pat[step];

      // Sparse taiko pulse
      if (step % 4 === 0 || (boss && step % 2 === 0 && step % 4 === 2)) {
        this.tone(boss ? 68 : 60, 0, 0.24, 'sine', boss ? 0.085 : 0.055, 38, 0, 'music');
        this.noise(0, 0.07, 190, boss ? 0.03 : 0.018, 'lowpass', 'music');
      }

      // Plucked koto / shamisen motif
      if (idx >= 0) {
        const f = SCALE[idx];
        this.tone(f, 0, 0.34, 'triangle', boss ? 0.070 : 0.052, f * 0.996, (step % 2 ? 0.2 : -0.2), 'music');
      }

      this._musicStep++;
    }, 360);
  },

  stopMusic(){
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
  },

  // ---------- ambient bed ----------
  startAmbience(){
    if (!this.ctx || this.drone || this.mute) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = 'sine'; o.frequency.value = 55;
      f.type = 'lowpass'; f.frequency.value = 190; f.Q.value = 0.4;
      g.gain.value = 0.018;
      o.connect(f); f.connect(g); g.connect(this.musicGain || this.master);
      o.start();
      this.drone = o;

      if (this.noiseBuf) {
        const s = this.ctx.createBufferSource();
        s.buffer = this.noiseBuf; s.loop = true;
        const wf = this.ctx.createBiquadFilter();
        wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
        const wg = this.ctx.createGain();
        wg.gain.value = 0.04;
        const lfo = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        lfo.frequency.value = 0.11; lg.gain.value = 0.02;
        lfo.connect(lg); lg.connect(wg.gain);
        lfo.start();
        s.connect(wf); wf.connect(wg); wg.connect(this.musicGain || this.master);
        s.start();
        this.wind = { s, lfo };
      }
    } catch (e) { /* ambience is optional */ }
  },

  stopAmbience(){
    try {
      if (this.drone) { this.drone.stop(); this.drone = null; }
      if (this.wind) {
        this.wind.s.stop();
        this.wind.lfo.stop();
        this.wind = null;
      }
    } catch (e) { /* ignore */ }
  },

  startDrone(){ this.startAmbience(); },
  stopDrone(){ this.stopAmbience(); }
};
