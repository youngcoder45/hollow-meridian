/**
 * Hollow Meridian &mdash; procedural audio.
 * All sound is synthesized with the Web Audio API (no external files).
 * First user gesture unlocks the AudioContext.
 */
import { SET } from './settings.js';

export const Audio = {
  ctx: null,
  master: null,
  mute: false,
  noiseBuf: null,
  drone: null,

  init(){
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.mute ? 0 : SET.vol;
    this.master.connect(this.ctx.destination);
    this.makeNoise();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.startDrone();
  },

  setMute(m){
    this.mute = !!m;
    if (this.master) this.master.gain.value = this.mute ? 0 : SET.vol;
    if (this.mute) this.stopDrone(); else this.startDrone();
  },

  makeNoise(){
    const sr = this.ctx.sampleRate;
    const len = sr * 1;
    this.noiseBuf = this.ctx.createBuffer(1, len, sr);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  },

  /** play a short tone */
  tone(freq, time = 0, dur = 0.1, type = 'sine', vol = 0.06, freq2 = null){
    if (!this.ctx || this.mute) return;
    const n = this.ctx.currentTime + time;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, n);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, n + dur);
    g.gain.setValueAtTime(vol, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + dur + 0.05);
    o.connect(g); g.connect(this.master);
    o.start(n); o.stop(n + dur + 0.08);
  },

  /** filtered noise burst */
  noise(time = 0, dur = 0.1, freq = 800, vol = 0.08, type = 'lowpass'){
    if (!this.ctx || this.mute || !this.noiseBuf) return;
    const n = this.ctx.currentTime + time;
    const s = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    s.buffer = this.noiseBuf;
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + dur + 0.05);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(n); s.stop(n + dur + 0.08);
  },

  // ---------- SFX ----------
  swing(){ this.tone(1700, 0, 0.05, 'triangle', 0.03, 900); this.noise(0, 0.06, 3500, 0.02, 'highpass'); },
  hit(){ this.tone(700, 0, 0.1, 'square', 0.06, 400); this.noise(0, 0.1, 600, 0.05, 'lowpass'); },
  deflect(){ this.tone(2000, 0, 0.25, 'sine', 0.05, 3200); this.noise(0, 0.1, 5500, 0.03, 'highpass'); },
  perfect(){ this.tone(2600, 0, 0.3, 'sine', 0.07, 5400); this.tone(3900, 0.09, 0.25, 'sine', 0.04); },
  clash(){ this.tone(620, 0, 0.2, 'sine', 0.08, 170); this.noise(0, 0.15, 450, 0.06, 'lowpass'); },
  danger(){ this.tone(900, 0, 0.14, 'sine', 0.07, 1350); this.tone(1350, 0.15, 0.14, 'sine', 0.05); },
  dodge(){ this.tone(720, 0, 0.06, 'triangle', 0.03, 1150); },
  hop(){ this.tone(520, 0, 0.08, 'triangle', 0.05, 900); },
  deathblow(){ this.tone(220, 0, 0.45, 'sawtooth', 0.1, 110); this.noise(0, 0.45, 300, 0.08, 'lowpass'); },
  revive(){
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, i * 0.06, 0.3, 'sine', 0.05));
  },
  postureBreak(){
    this.tone(150, 0, 0.5, 'sawtooth', 0.09, 70);
  },
  emblem(){ this.tone(1600, 0, 0.1, 'sine', 0.04, 2500); },
  waveStart(){ this.tone(130, 0, 0.5, 'sine', 0.15, 52); },
  bossAppear(){
    this.tone(110, 0, 0.7, 'sawtooth', 0.12, 220);
    this.noise(0, 0.7, 150, 0.1, 'lowpass');
  },

  // ---------- ambient drone ----------
  startDrone(){
    if (!this.ctx || this.drone || this.mute) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const f = this.ctx.createBiquadFilter();
    o.type = 'sine'; o.frequency.value = 58;
    f.type = 'lowpass'; f.frequency.value = 200; f.Q.value = 0.4;
    g.gain.value = 0.012;
    o.connect(f); f.connect(g); g.connect(this.master);
    o.start();
    this.drone = o;
  },
  stopDrone(){
    if (this.drone){
      try { this.drone.stop(); } catch (e) {}
      this.drone = null;
    }
  }
};
