/**
 * Hollow Meridian — procedural audio.
 * Everything is synthesised with the Web Audio API (no external sound files).
 * The first user gesture (Begin the hunt) unlocks the AudioContext.
 *
 * The sound grammar follows the design doc: every attack tell has an
 * audible shape — a soft breath for standard attacks, and a two-tone cue
 * for perilous attacks (metallic ring = thrust, low bell = sweep,
 * detuned hum = grab).
 */
import { SET } from './settings.js';

export const Audio = {
  ctx: null,
  master: null,
  mute: false,
  noiseBuf: null,
  drone: null,
  wind: null,
  musicTimer: null,
  musicStep: 0,

  init(){
    this.mute = !!SET.mute;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this.mute) { this.startAmbience(); this.startMusic(); }
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.mute ? 0 : SET.vol;
      this.master.connect(this.ctx.destination);
      this.makeNoise();
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this.mute) { this.startAmbience(); this.startMusic(); }
    } catch (e) {
      this.ctx = null;
    }
  },

  setMute(m){
    this.mute = !!m;
    SET.mute = this.mute;
    if (this.master) this.master.gain.value = this.mute ? 0 : SET.vol;
    if (this.mute) { this.stopAmbience(); this.stopMusic(); }
    else { this.startAmbience(); this.startMusic(); }
  },

  setVolume(v){
    if (this.master) this.master.gain.value = this.mute ? 0 : v;
  },

  makeNoise(){
    const sr = this.ctx.sampleRate;
    const len = sr * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, sr);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },

  /** play a short tone, optionally sweeping to a second frequency */
  tone(freq, time = 0, dur = 0.1, type = 'sine', vol = 0.06, freq2 = null, pan = 0){
    if (!this.ctx || this.mute) return;
    try {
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
      g.connect(this.master);
      o.start(n); o.stop(n + dur + 0.08);
    } catch (e) { /* ignore audio errors */ }
  },

  /** filtered noise burst */
  noise(time = 0, dur = 0.1, freq = 800, vol = 0.08, type = 'lowpass', pan = 0){
    if (!this.ctx || this.mute || !this.noiseBuf) return;
    try {
      const n = this.ctx.currentTime + Math.max(0, time);
      const s = this.ctx.createBufferSource();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      s.buffer = this.noiseBuf;
      f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, n);
      g.gain.exponentialRampToValueAtTime(0.001, n + dur + 0.05);
      s.connect(f);
      if (pan && this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        f.connect(p); p.connect(g);
      } else {
        f.connect(g);
      }
      g.connect(this.master);
      s.start(n); s.stop(n + dur + 0.08);
    } catch (e) { /* ignore audio errors */ }
  },

  // ---------- SFX ----------
  swing(){
    this.tone(1500, 0, 0.06, 'triangle', 0.035, 780);
    this.noise(0, 0.07, 3200, 0.028, 'highpass');
  },
  hit(){
    this.tone(150, 0, 0.14, 'sine', 0.12, 70);
    this.noise(0, 0.09, 1200, 0.07, 'lowpass');
    this.tone(900, 0, 0.05, 'square', 0.035, 420);
  },
  hurt(){
    this.tone(110, 0, 0.2, 'sawtooth', 0.09, 55);
    this.noise(0, 0.16, 700, 0.08, 'lowpass');
  },
  block(){
    this.tone(420, 0, 0.12, 'square', 0.045, 210);
    this.noise(0, 0.08, 1800, 0.05, 'bandpass');
  },
  clash(){
    this.tone(720, 0, 0.12, 'triangle', 0.06, 1400);
    this.noise(0, 0.06, 2600, 0.035, 'highpass');
  },
  deflect(){ this.tone(1900, 0, 0.22, 'sine', 0.055, 3000); this.noise(0, 0.09, 5200, 0.045, 'highpass'); },
  perfect(){
    this.tone(2500, 0, 0.3, 'sine', 0.075, 5200);
    this.tone(3750, 0.07, 0.26, 'sine', 0.045);
    this.noise(0, 0.14, 6000, 0.04, 'highpass');
  },
  /** attack wind-up cue (three distinct perilous timbres + soft std breath) */
  danger(at, pan = 0){
    if (at === 'thr') {
      this.tone(1400, 0, 0.14, 'triangle', 0.05, 2100, pan);
      this.tone(2100, 0.14, 0.16, 'sine', 0.06, 2600, pan);
      this.noise(0, 0.08, 2400, 0.025, 'highpass', pan);
    } else if (at === 'swp') {
      this.tone(330, 0, 0.2, 'sine', 0.075, 220, pan);
      this.tone(165, 0.18, 0.24, 'triangle', 0.06, 110, pan);
      this.noise(0, 0.12, 500, 0.035, 'lowpass', pan);
    } else if (at === 'grab') {
      this.tone(310, 0, 0.3, 'sawtooth', 0.035, 290, pan);
      this.tone(466, 0.05, 0.3, 'sawtooth', 0.03, 420, pan);
      this.noise(0, 0.12, 320, 0.025, 'lowpass', pan);
    } else {
      this.noise(0, 0.09, 900, 0.04, 'bandpass', pan);
      this.tone(240, 0, 0.08, 'sine', 0.025, 180, pan);
    }
  },
  dodge(){ this.tone(700, 0, 0.06, 'triangle', 0.035, 1150); this.noise(0, 0.07, 1800, 0.03, 'bandpass'); },
  hop(){ this.tone(480, 0, 0.08, 'triangle', 0.05, 860); },
  hopLand(){ this.tone(150, 0, 0.08, 'sine', 0.05, 90); this.noise(0, 0.06, 500, 0.035, 'lowpass'); },
  footstep(){
    this.tone(95, 0, 0.045, 'sine', 0.018, 65);
    this.noise(0, 0.055, 260, 0.025, 'lowpass');
  },
  shock(){ this.tone(90, 0, 0.4, 'sawtooth', 0.1, 44); this.noise(0, 0.3, 500, 0.1, 'lowpass'); },
  deathblow(){
    this.tone(180, 0, 0.5, 'sawtooth', 0.11, 60);
    this.noise(0, 0.4, 2600, 0.07, 'highpass');
    this.noise(0, 0.5, 320, 0.09, 'lowpass');
  },
  enemyDeath(){
    this.tone(170, 0, 0.28, 'sawtooth', 0.065, 58);
    this.noise(0, 0.24, 720, 0.055, 'lowpass');
  },
  fireIgnite(){
    this.tone(150, 0, 0.32, 'sawtooth', 0.045, 72);
    this.noise(0, 0.38, 620, 0.055, 'lowpass');
  },
  fireBurn(){
    this.noise(0, 0.12, 460, 0.025, 'bandpass');
    this.tone(86, 0, 0.12, 'sine', 0.02, 60);
  },
  revive(){
    [392, 523, 659, 880].forEach((f, i) => this.tone(f, i * 0.07, 0.35, 'sine', 0.055));
    this.noise(0, 0.5, 5000, 0.02, 'highpass');
  },
  postureBreak(){ this.tone(150, 0, 0.5, 'sawtooth', 0.095, 65); this.noise(0, 0.3, 900, 0.07, 'lowpass'); },
  emblem(){ this.tone(1700, 0, 0.12, 'sine', 0.04, 2600); },
  uiClick(){ this.tone(620, 0, 0.045, 'triangle', 0.028, 780); this.noise(0, 0.03, 2400, 0.012, 'highpass'); },
  pause(){ this.tone(360, 0, 0.1, 'sine', 0.035, 240); },
  resume(){ this.tone(240, 0, 0.1, 'sine', 0.035, 360); },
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

  // ---------- ambient bed ----------
  startAmbience(){
    if (!this.ctx || this.drone || this.mute) return;
    try {
      // Low drone
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = 'sine'; o.frequency.value = 55;
      f.type = 'lowpass'; f.frequency.value = 190; f.Q.value = 0.4;
      g.gain.value = 0.018;
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start();
      this.drone = o;

      // Wind (looped filtered noise with a slow LFO breathing)
      if (this.noiseBuf) {
        const s = this.ctx.createBufferSource();
        s.buffer = this.noiseBuf; s.loop = true;
        const wf = this.ctx.createBiquadFilter();
        wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
        const wg = this.ctx.createGain();
        wg.gain.value = 0.045;
        const lfo = this.ctx.createOscillator();
        const lg = this.ctx.createGain();
        lfo.frequency.value = 0.11; lg.gain.value = 0.022;
        lfo.connect(lg); lg.connect(wg.gain);
        lfo.start();
        s.connect(wf); wf.connect(wg); wg.connect(this.master);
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

  /* Sparse procedural taiko pulse so the arena has a musical bed. */
  startMusic(){
    if (!this.ctx || this.musicTimer || this.mute) return;
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.mute) return;
      const step = this.musicStep++ % 8;
      if (step === 0 || step === 3 || step === 6) {
        this.tone(64, 0, 0.42, 'sine', 0.045, 42);
        this.noise(0, 0.16, 180, 0.025, 'lowpass');
      }
      if (step === 4) this.tone(196, 0, 0.5, 'triangle', 0.012, 174);
    }, 720);
  },

  stopMusic(){
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  },

  // legacy alias
  startDrone(){ this.startAmbience(); },
  stopDrone(){ this.stopAmbience(); }
};
