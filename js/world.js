/**
 * Hollow Meridian — world simulation.
 *
 * Owns the 4-wave encounter (plus Tutorial & Practice modes), enemy AI state
 * machine, attack-token budget, posture / deflect / perilous-attack rules,
 * boss phases (with Phase-2 fire pools & double-sweep), camera state machine,
 * capped particles, floating combat text, damage numbers, scoring, and
 * progression/achievement tracking.
 */
import { SET } from './settings.js';
import { Player, Enemy, Particle, FloatingText, ATK, AI_STATE } from './entities.js';
import {
  DEFLECT_WINDOW,
  DEFLECT_SPAM_MAX,
  DEFLECT_SPAM_WINDOW,
  DEFLECT_JAM_FRAMES,
  SWING_TOTAL_FRAMES,
  SWING_ACTIVE_FRAME,
  SHOCK_TOTAL_FRAMES,
  SHOCK_RADIUS,
  SHOCK_COST,
  THRUST_COUNTER_DOT,
  enemyHitbox,
  hitTest,
  playerHitbox,
  pointInArc,
  addPosture,
  isPerfectDeflect
} from './combat.js';
import { recordRun, unlockAchievement, loadRecords } from './progression.js';
import { TutorialController } from './tutorial.js';

const PI2 = Math.PI * 2;
export const MAX_WAVES = 4;
const BASE_MAX_PARTICLES = 240;

/* Wave line-up: Initiation → Pressure → Trial → Final Duel. */
const WAVES = [
  ['foot', 'foot'],
  ['foot', 'foot', 'lance'],
  ['revenant', 'reav'],
  ['boss']
];

const WAVE_TITLES = [
  'Wave 1 · Initiation',
  'Wave 2 · Pressure',
  'Wave 3 · Trial',
  'Matsuri, the Lantern Duelist'
];

const WAVE_SUBS = [
  'Ashen footmen test your blade',
  'A hook-spear lancer joins the hunt',
  'The lantern revenant and heavy guard descend',
  'Keeper of the lanterns'
];

const ARENA_R = 492;       // player movement bound
const ENEMY_R = 502;       // enemy movement bound

/* ------------------------------------------------------------------ */
/* Camera — Open / Skirmish / Duel with hysteresis and hit-stop punch   */
/* ------------------------------------------------------------------ */
export class Camera {
  constructor(){
    this.x = 0;
    this.y = 0;
    this.z = 0.92;
    this.ky = 0.72;
    this.state = 'o';
    this.blend = 0;
    this.punch = 0;
  }

  update(player, enemies, input, w, h){
    const alive = enemies.filter(e => !e.dead);
    let want = 'o';
    let dm = 1e9;
    let bossNear = false;
    alive.forEach(e => {
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < dm) dm = d;
      if (e.k === 'boss' && d < 430) bossNear = true;
    });
    if (bossNear || (alive.length === 1 && dm < 330)) want = 'd';
    else if (alive.length >= 1 && dm < 430) want = 's';

    if (want !== this.state) {
      this.blend++;
      const need = want === 'd' ? 26 : 70;
      if (this.blend >= need) { this.state = want; this.blend = 0; }
    } else {
      this.blend = 0;
    }

    const zoom = SET.zoom;
    const base = { o: 0.92, s: 1.04, d: 1.32 }[this.state];
    const motionScale = SET.reducedMotion ? 0 : 1;
    const tz = zoom * base * (1 + this.punch * motionScale);
    const tk = { o: 0.72, s: 0.68, d: 0.60 }[this.state];
    this.z += (tz - this.z) * 0.055;
    this.ky += (tk - this.ky) * 0.055;
    this.punch *= 0.82;
    if (this.punch < 0.002) this.punch = 0;

    let bx = 0, by = 0;
    if (alive.length) {
      if (this.state === 'd') {
        let near = alive[0];
        let nd = Math.hypot(near.x - player.x, near.y - player.y);
        for (let i = 1; i < alive.length; i++) {
          const d = Math.hypot(alive[i].x - player.x, alive[i].y - player.y);
          if (d < nd) { nd = d; near = alive[i]; }
        }
        bx = (near.x - player.x) * 0.22;
        by = (near.y - player.y) * 0.22;
      }
      if (!SET.reducedMotion) {
        const lookX = (((input && input.mx) || w / 2) - w / 2) / this.z * 0.11;
        const lookY = (((input && input.my) || h / 2) - h / 2) / (this.z * this.ky) * 0.11;
        bx += Math.max(-52, Math.min(52, lookX));
        by += Math.max(-42, Math.min(42, lookY));
      }
    }

    let tx = player.x + bx;
    let ty = player.y + by;
    tx = Math.max(-460, Math.min(460, tx));
    ty = Math.max(-460, Math.min(460, ty));
    this.x += (tx - this.x) * 0.09;
    this.y += (ty - this.y) * 0.09;
  }
}

/* ------------------------------------------------------------------ */
/* World                                                               */
/* ------------------------------------------------------------------ */
export class World {
  constructor(w, h){
    this.w = w;
    this.h = h;
    this.mode = 'standard'; // standard | tutorial | practice
    this.practiceKind = 'foot';
    this.tutorial = new TutorialController();
    this.player = new Player();
    this.enemies = [];
    this.particles = [];
    this.texts = [];
    this.damageNumbers = [];
    this.hazards = [];
    this.leaves = [];
    this.camera = new Camera();
    this.achQueue = [];
    this.achToast = null;
    this.achToastT = 0;
    this.lastRunResult = null;
    this.reset('standard');
  }

  reset(mode = 'standard', practiceKind = 'foot'){
    this.mode = mode;
    this.practiceKind = practiceKind || 'foot';
    this.player = new Player();
    this.enemies = [];
    this.particles = [];
    this.texts = [];
    this.damageNumbers = [];
    this.hazards = [];
    this.camera = new Camera();
    this.state = 'PLAYING';
    this.wave = 0;
    this.wavesCleared = 0;
    this.waveTimer = 0;
    this.waveDmgStart = 0;
    this.waveNoDamage = false;
    this.lastStandClear = false;
    this.kills = 0;
    this.perilousCd = 0;
    this.shake = 0;
    this.flash = 0;
    this.hitstop = 0;
    this.msg = '';
    this.msgSub = '';
    this.msgT = 0;
    this.subT = 0;
    this.lowHpTint = 0;
    this.paused = false;
    this.t = 0;
    this.endT = 0;
    this.victoryDelay = 0;
    this.reviveFx = 0;
    this.dying = false;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.perfectStreak = 0;
    this.bestPerfectStreak = 0;
    this.bestScore = this.loadBestScore();
    this.isNewBest = false;
    this.lastScoreGain = 0;
    this.lastScoreLabel = '';
    this.lastScoreT = 0;
    this.lastRunResult = null;
    this.achQueue = [];
    this.achToast = null;
    this.achToastT = 0;

    this.S = {
      t: 0, df: 0, pf: 0, db: 0, hits: 0, swings: 0, taken: 0, dg: 0, cn: 0, hops: 0
    };

    // screen-space falling maple leaves (scaled by particle density)
    this.leaves = [];
    const leafCount = Math.round(44 * Math.min(1, SET.particles || 1));
    for (let i = 0; i < leafCount; i++) {
      this.leaves.push({
        x: Math.random() * (this.w + 100),
        y: Math.random() * (this.h + 40),
        vy: 0.7 + Math.random() * 1.25,
        vx: -0.5 - Math.random() * 0.85,
        r: Math.random() * 6,
        rv: (Math.random() - 0.5) * 0.1,
        s: 3 + Math.random() * 3.4,
        c: ['#b5321f', '#d9632a', '#e39a35', '#8f2318'][i % 4]
      });
    }

    if (mode === 'tutorial') {
      this.tutorial.start(this);
    } else if (mode === 'practice') {
      this.tutorial.stop();
      this.player.em = 4;
      this.player.rev = 3;
      this.spawnPracticeEnemy(this.practiceKind);
    } else {
      this.tutorial.stop();
      this.spawn(0);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Spawning & waves                                                    */
  /* ------------------------------------------------------------------ */
  spawnTutorialEnemy(kind, scriptMode){
    const P = this.player;
    const x = 0;
    const y = -115;
    const e = new Enemy(kind, x, y);
    e.scriptMode = scriptMode || 'passive';
    e.cd = 42;
    const toP = Math.atan2(P.y - y, P.x - x);
    e.lk = toP; e.fa = toP; e.wa = toP;
    if (scriptMode === 'passive') e.hp = 120;
    if (scriptMode === 'std_only' || scriptMode === 'thr_only' || scriptMode === 'swp_only') {
      e.hp = 200;
      e.mhp = 200;
    }
    this.enemies = [e];
    return e;
  }

  spawnPracticeEnemy(kind){
    this.practiceKind = kind || 'foot';
    const P = this.player;
    P.hp = P.maxHp;
    P.po = 0;
    P.stun = 0;
    P.em = Math.max(4, P.em);
    const e = new Enemy(this.practiceKind, 0, -155);
    e.cd = 52;
    const toP = Math.atan2(P.y - e.y, P.x - e.x);
    e.lk = toP; e.fa = toP; e.wa = toP;
    this.enemies = [e];
    this.hazards = [];
    this.msg = `Practice · ${e.name}`;
    this.msgSub = `${e.role} — spar freely with infinite recovery`;
    this.msgT = 125;
    this.subT = 125;
    return e;
  }

  spawn(index){
    const defs = WAVES[index];
    const P = this.player;
    this.waveDmgStart = this.S.taken;
    this.enemies = defs.map((kind, i) => {
      let x, y;
      if (kind === 'boss') {
        x = 0; y = -188;
      } else {
        const n = defs.length;
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * (n > 1 ? 0.92 : 0) + (Math.random() - 0.5) * 0.16;
        const dist = 264 + i * 20;
        x = Math.cos(a) * dist;
        y = Math.sin(a) * dist - 20;
      }
      const e = new Enemy(kind, x, y);
      const toP = Math.atan2(P.y - y, P.x - x);
      e.lk = toP; e.fa = toP; e.wa = toP;
      if (kind === 'boss') { e.cd = 72; e.animT = 0; }
      return e;
    });
    this.hazards = [];
    this.waveTimer = 0;
    this.msg = WAVE_TITLES[index] || `Wave ${index + 1} of ${MAX_WAVES}`;
    this.msgSub = WAVE_SUBS[index] || '';
    this.msgT = 175;
    this.subT = 175;
    if (index === 3) {
      this.camera.state = 'd';
      this.camera.blend = 0;
      this.camera.x = 0;
      this.camera.y = 20;
      this.perilousCd = 55;
    }
  }

  nextWave(audio){
    if (this.mode !== 'standard') return;
    const waveDmg = this.S.taken - this.waveDmgStart;
    this.wavesCleared = Math.min(MAX_WAVES, this.wave + 1);
    if (waveDmg === 0) {
      this.waveNoDamage = true;
      this.tryUnlockAchievement('untouched', audio);
    }
    if (this.player.hp > 0 && this.player.hp < this.player.maxHp * 0.25) {
      this.lastStandClear = true;
      this.tryUnlockAchievement('last_stand', audio);
    }
    this.addScore(400, 'Wave Cleared', false);
    this.wave++;
    if (this.wave >= WAVES.length) {
      this.addScore(500, 'Victory Bonus', false);
      this.finalizeEnd('VICTORY', audio);
      return;
    }
    const P = this.player;
    P.hp = Math.min(P.maxHp, P.hp + 30);
    P.po = Math.max(0, P.po - 35);
    this.waveTimer = 0;
    this.spawn(this.wave);
    audio.waveStart();
    if (this.wave === 3) audio.bossAppear();
  }

  finalizeEnd(endState, audio){
    this.state = endState;
    this.endT = 0;
    this.hazards = [];
    this.waveTimer = 0;
    if (endState === 'VICTORY') {
      this.screenShake(10);
      this.spawnFlash(8);
      audio.victory();
    } else {
      this.screenShake(18);
      this.spawnFlash(10);
      audio.death();
    }
    audio.setScene?.('end');
    if (this.mode === 'standard') {
      const summary = {
        victory: endState === 'VICTORY',
        score: this.score,
        timeSecs: Math.max(1, Math.floor(this.S.t / 60)),
        wavesCleared: this.wavesCleared,
        kills: this.kills,
        deflects: this.S.df,
        perfects: this.S.pf,
        deathblows: this.S.db,
        counters: this.S.cn,
        hops: this.S.hops,
        damageTaken: this.S.taken,
        bestStreak: this.bestCombo,
        bestPerfectStreak: this.bestPerfectStreak,
        waveNoDamage: this.waveNoDamage,
        lastStandClear: this.lastStandClear
      };
      this.lastRunResult = recordRun(summary);
      if (this.lastRunResult.newAchievements.length) {
        this.lastRunResult.newAchievements.forEach(a => this.queueAchievementToast(a, audio));
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Scoring, combo streak & achievements                                */
  /* ------------------------------------------------------------------ */
  loadBestScore(){
    try {
      const rec = loadRecords();
      const legacy = Number(localStorage.getItem('hm_best_score')) || 0;
      return Math.max(rec.bestScore || 0, legacy);
    } catch (e) {
      return 0;
    }
  }

  addScore(base, label = '', incCombo = true){
    if (this.mode !== 'standard') return;
    if (incCombo) {
      this.combo++;
      if (this.combo > this.bestCombo) this.bestCombo = this.combo;
    }
    const mult = incCombo ? Math.min(2, 1 + Math.floor(this.combo / 3) * 0.25) : 1;
    const pts = Math.round(base * mult);
    this.score += pts;
    this.lastScoreGain = pts;
    this.lastScoreLabel = label;
    this.lastScoreT = 95;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      try {
        localStorage.setItem('hm_best_score', String(this.bestScore));
      } catch (e) { /* ignore storage errors */ }
    }
  }

  tryUnlockAchievement(id, audio){
    if (this.mode !== 'standard') return;
    const meta = unlockAchievement(id);
    if (meta) this.queueAchievementToast(meta, audio);
  }

  queueAchievementToast(meta, audio){
    this.achQueue.push(meta);
    if (audio && audio.achievement) audio.achievement();
  }

  /* ------------------------------------------------------------------ */
  /* FX helpers (capped particle budget)                                 */
  /* ------------------------------------------------------------------ */
  pushParticle(p){
    const cap = Math.max(40, Math.round(BASE_MAX_PARTICLES * (SET.particles || 1)));
    if (this.particles.length >= cap) this.particles.shift();
    this.particles.push(p);
  }

  dn(x, y, v, isHit){
    this.damageNumbers.push({ x, y, v, life: 0, maxLife: 42, h: isHit ? 1 : 0, offset: 0 });
  }

  spawnSpark(x, y, n, color, speed = 5, life = 14, size = 1.4){
    const count = Math.max(1, Math.round(n * (SET.particles || 1)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * PI2;
      const v = speed * (0.35 + Math.random());
      this.pushParticle(new Particle(
        x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 6,
        'spark', color, life + Math.random() * 10,
        Math.cos(a) * v, Math.sin(a) * v, 0.8 + Math.random() * 3, size * (0.7 + Math.random() * 0.6)
      ));
    }
  }

  spawnBlood(x, y, n){
    const count = Math.max(1, Math.round(n * (SET.particles || 1)));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * PI2;
      const v = 1 + Math.random() * 3.6;
      this.pushParticle(new Particle(
        x, y, 'blood', Math.random() < 0.3 ? '#d8342a' : '#9c1f18',
        18 + Math.random() * 16,
        Math.cos(a) * v, Math.sin(a) * v, 1.2 + Math.random() * 3.6,
        1.4 + Math.random() * 1.6
      ));
    }
  }

  spawnDust(x, y, vx, vy, n = 2){
    if (SET.reducedMotion) return;
    const count = Math.max(1, Math.round(n * (SET.particles || 1)));
    for (let i = 0; i < count; i++) {
      this.pushParticle(new Particle(
        x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 6,
        'dust', '#a5957f', 16 + Math.random() * 8,
        vx + (Math.random() - 0.5) * 0.7, vy + (Math.random() - 0.5) * 0.5,
        0.35, 2.2 + Math.random() * 2
      ));
    }
  }

  spawnText(x, y, text, color, life = 55){
    this.texts.push(new FloatingText(x, y, text, color, life));
  }

  screenShake(n){
    if (SET.reducedMotion) return;
    this.shake = Math.max(this.shake, n);
  }

  spawnFlash(n){
    if (SET.reducedFlash) {
      this.flash = Math.max(this.flash, Math.min(3, Math.ceil(n * 0.35)));
      return;
    }
    this.flash = Math.max(this.flash, n);
  }

  /* ------------------------------------------------------------------ */
  /* Boss hazards (lantern fire)                                         */
  /* ------------------------------------------------------------------ */
  addFire(x, y, r, warn, life){
    const rad = Math.hypot(x, y);
    if (rad > 465) { x *= 465 / rad; y *= 465 / rad; }
    this.hazards.push({ x, y, r, warn, warnMax: warn, life, t: 0, hurtCd: 0 });
  }

  updateHazards(P, audio){
    if (!this.hazards.length) return;
    let ignited = false;
    for (const h of this.hazards) {
      h.t++;
      if (h.hurtCd > 0) h.hurtCd--;
      if (h.t === h.warn + 1) {
        if (!ignited) audio.fireIgnite?.();
        ignited = true;
        this.spawnSpark(h.x, h.y - 8, 14, '#ff9a4a', 5, 18, 1.6);
        this.screenShake(4);
      }
      const active = h.t > h.warn && h.t < h.warn + h.life;
      if (active) {
        if (h.t % 4 === 0) {
          const a = Math.random() * PI2;
          const d = Math.sqrt(Math.random()) * h.r * 0.9;
          this.pushParticle(new Particle(
            h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * 0.8,
            'ember', Math.random() < 0.5 ? '#ff9a4a' : '#ffd27a',
            24 + Math.random() * 22,
            (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7,
            1.1 + Math.random() * 1.5, 1.4 + Math.random() * 1.5
          ));
        }
        if (h.hurtCd <= 0 && P.iv <= 0 && P.hp > 0 &&
            Math.hypot(P.x - h.x, P.y - h.y) < h.r) {
          h.hurtCd = 38;
          this.damagePlayer(7, 12, audio);
          audio.fireBurn?.();
          this.spawnText(P.x, P.y - 66, 'Scorched', '#ffad5a', 44);
        }
      }
    }
    this.hazards = this.hazards.filter(h => h.t < h.warn + h.life);
  }

  checkBossPhase(audio){
    const boss = this.enemies.find(e => e.k === 'boss' && !e.dead);
    if (!boss || boss.phase >= 2) return;
    if (boss.hp <= boss.mhp * 0.6) {
      boss.phase = 2;
      boss.cd = Math.min(boss.cd, 32);
      this.msg = 'The lanterns ignite';
      this.msgSub = 'Matsuri enters Phase II — watch for double sweeps & flame';
      this.msgT = 135;
      this.subT = 135;
      this.screenShake(12);
      this.spawnFlash(9);
      audio.bossAppear();
      this.spawnSpark(boss.x, boss.y - 50, 42, '#ff9a4a', 7, 28, 2.1);
      for (let i = 0; i < 4; i++) {
        const a = i * (PI2 / 4) + Math.PI / 4;
        this.addFire(boss.x + Math.cos(a) * 150, boss.y + Math.sin(a) * 150, 74, 56, 270);
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Death / kills                                                       */
  /* ------------------------------------------------------------------ */
  killEnemy(e){
    if (e.counted) return;
    e.counted = true;
    if (this.mode === 'standard') {
      this.kills++;
      const killPts = { foot: 150, lance: 200, reav: 300, revenant: 250, boss: 1500 }[e.k] || 150;
      this.addScore(killPts, e.k === 'boss' ? 'Duelist Slain' : 'Foe Slain', true);
    }
    const P = this.player;
    P.em = Math.min(6, P.em + 1);
    this.spawnSpark(e.x, e.y - 26, 18, '#ffe7b0', 5.8, 22, 1.7);
    if (this.mode === 'standard' && this.kills % 2 === 0 && P.rev < 3) {
      P.rev++;
      this.spawnText(P.x, P.y - 72, 'Ember Restored', '#ffd98a', 85);
    }
  }

  lethalHit(e, audio){
    // The Lantern Revenant rises once more before staying down.
    if (e.k === 'revenant' && !e.revived && this.mode !== 'tutorial') {
      e.revived = true;
      e.dead = true;
      e.st = AI_STATE.DEATH;
      e.reviveT = 105;
      e.hp = 0;
      e.po = 0;
      this.spawnText(e.x, e.y - 80, 'Lantern Flickers', '#8ff2e6', 88);
      this.spawnSpark(e.x, e.y - 34, 26, '#8ff2e6', 6, 24, 1.8);
      this.screenShake(6);
      audio?.enemyDeath?.();
      return;
    }
    e.dead = true;
    e.deathT = e.k === 'boss' ? 46 : 26;
    e.hp = 0;
    e.st = AI_STATE.DEATH;
    this.killEnemy(e);
    if (e.k === 'boss' && this.mode === 'standard') {
      // Dramatic final deathblow moment before Victory overlay appears
      this.victoryDelay = 52;
      this.spawnText(e.x, e.y - 122, 'SHINOBI EXECUTION', '#ffe28a', 96);
      this.spawnSpark(e.x, e.y - 34, 48, '#ffd27a', 9, 32, 2.2);
      if (audio) audio.bossFall && audio.bossFall();
    } else {
      audio?.enemyDeath?.();
    }
  }

  reviveRevenant(e, audio){
    e.dead = false;
    e.deathT = 0;
    e.hp = Math.ceil(e.mhp * 0.55);
    e.po = 0;
    e.st = AI_STATE.RECOVERY;
    e.tm = 34;
    e.cd = 50;
    e.flash = 12;
    e.reviveT = 0;
    e.at = '';
    this.spawnText(e.x, e.y - 80, 'Lantern Relit', '#8ff2e6', 88);
    this.spawnSpark(e.x, e.y - 30, 32, '#b9fff4', 6.5, 26, 2);
    this.screenShake(8);
    audio.emblem();
  }

  checkStagger(e, audio){
    if (e.po >= 100 && e.st !== AI_STATE.STAGGER) {
      e.st = AI_STATE.STAGGER;
      e.tm = e.k === 'boss' ? 175 : 155;
      e.po = 100;
      e.at = '';
      e.combo = 0;
      e.doubleSweep = false;
      this.spawnText(e.x, e.y - (e.k === 'boss' ? 108 : 84), 'Posture Broken', '#ffe7b0', 76);
      this.screenShake(9);
      this.spawnFlash(5);
      audio.postureBreak();
      if (this.mode === 'tutorial') this.tutorial.onEvent('postureBreak', 1, this, audio);
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Damage                                                              */
  /* ------------------------------------------------------------------ */
  damagePlayer(n, po, audio){
    const P = this.player;
    const mult = (P.stun > 0 ? 1.8 : 1) * SET.diff;
    const dealt = Math.max(1, Math.round(n * mult));
    P.hp -= dealt;
    this.combo = 0;
    this.perfectStreak = 0;
    if (this.mode === 'standard') this.S.taken += dealt;
    this.dn(P.x, P.y - 10, dealt, 1);
    P.po = Math.min(100, P.po + po);
    P.poRegenDelay = 70;
    P.flash = 8;
    this.screenShake(8);
    this.spawnBlood(P.x, P.y - 24, 12);
    audio.hurt();
    if (P.po >= 100 && P.stun <= 0) {
      P.stun = 90;
      P.po = 0;
      this.spawnText(P.x, P.y - 78, 'Posture Broken', '#ff6e52', 92);
      this.screenShake(12);
      audio.postureBreak();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Shockwave activation (usable by KeyQ and HUD button)                */
  /* ------------------------------------------------------------------ */
  triggerShockwave(audio){
    const P = this.player;
    if (this.state !== 'PLAYING' || this.paused) return false;
    if (P.at > 0 || P.dd > 0 || P.stun > 0) return false;
    if (P.em < SHOCK_COST) {
      this.spawnText(P.x, P.y - 68, `Need ${SHOCK_COST} Emblems`, '#c9b496', 40);
      if (audio && audio.deny) audio.deny();
      return false;
    }
    P.em -= SHOCK_COST;
    P.shock = true;
    P.at = SHOCK_TOTAL_FRAMES;
    P.atMax = SHOCK_TOTAL_FRAMES;
    P.atPhase = 'startup';
    P.swingId++;
    P.hitIds.clear();
    P.atkCd = 14;
    P.ab = 0;
    audio.shock();
    return true;
  }

  /* ------------------------------------------------------------------ */
  /* Player strike lands (active frame of the swing)                     */
  /* ------------------------------------------------------------------ */
  playerStrike(P, audio){
    const shock = P.shock;
    P.shock = false;
    this.S.swings++;

    if (shock) {
      P.shockFx = 26;
      this.screenShake(12);
      this.spawnFlash(6);
      this.hitstop = Math.max(this.hitstop, 3);
      this.camera.punch = Math.max(this.camera.punch, 0.024);
      this.spawnSpark(P.x, P.y - 20, 34, '#ffd98a', 8, 24, 2.2);
      audio.shock();
      if (this.mode === 'tutorial') this.tutorial.onEvent('shockwave', 1, this, audio);
      let hitAny = false;
      this.enemies.slice().forEach(e => {
        if (e.dead || e.st === AI_STATE.DEATH) return;
        const dx = e.x - P.x, dy = e.y - P.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > SHOCK_RADIUS) return;
        hitAny = true;
        e.x += dx / d * 82;
        e.y += dy / d * 82;
        e.hp -= 6;
        e.flash = 6;
        e.staggerKick = 6;
        e.staggerAng = Math.atan2(dy, dx);
        this.addScore(40, 'Shockwave', true);
        this.dn(e.x, e.y - 6, 6, 0);
        this.spawnSpark(e.x, e.y - 24, 10, '#ffe7b0', 5, 16, 1.6);
        addPosture(e, 26);
        if (e.hp <= 0) {
          if (e.k === 'boss') { e.hp = 1; e.po = 100; }
          else { this.lethalHit(e, audio); return; }
        }
        this.checkStagger(e, audio);
      });
      if (hitAny) {
        this.S.hits++;
        this.screenShake(10);
      }
      return;
    }

    const hb = playerHitbox(P);
    let hitAny = false;
    this.enemies.slice().forEach(e => {
      if (e.dead || e.st === AI_STATE.DEATH) return;
      if (P.hitIds.has(e.id)) return; // guarantee max 1 hit per swing per enemy
      if (!pointInArc(e.x, e.y, hb)) return;
      P.hitIds.add(e.id);
      hitAny = true;

      const hitAng = Math.atan2(e.y - P.y, e.x - P.x);

      // ---- Deathblow on a staggered foe ----
      if (e.st === AI_STATE.STAGGER) {
        this.S.db++;
        P.finishFx = 10;
        this.addScore(300, 'Deathblow', true);
        e.pips--;
        const isFinalBossKill = e.k === 'boss' && e.pips <= 0;
        this.hitstop = Math.max(this.hitstop, isFinalBossKill ? 14 : 7);
        this.screenShake(isFinalBossKill ? 18 : 14);
        this.spawnFlash(isFinalBossKill ? 16 : 12);
        this.spawnBlood(e.x, e.y - 26, isFinalBossKill ? 56 : 40);
        this.spawnSpark(e.x, e.y - 26, isFinalBossKill ? 34 : 20, '#ffe7b0', 8, 24, 1.9);
        this.spawnText(e.x, e.y - (e.k === 'boss' ? 112 : 88), 'Deathblow', '#ffd98a', 84);
        P.em = Math.min(6, P.em + 1);
        audio.deathblow();
        if (this.mode === 'standard') this.tryUnlockAchievement('first_blood', audio);
        if (this.mode === 'tutorial') this.tutorial.onEvent('deathblow', 1, this, audio);
        if (e.pips <= 0) {
          this.lethalHit(e, audio);
        } else {
          e.po = 0;
          e.st = AI_STATE.RECOVERY;
          e.tm = 60;
          e.at = '';
          e.combo = 0;
          e.doubleSweep = false;
          this.spawnText(e.x, e.y - 104, 'Pip Broken', '#ece5d3', 78);
        }
        return;
      }

      // ---- Normal hit ----
      e.hp -= 8;
      e.flash = 6;
      e.staggerKick = e.k === 'reav' ? 3 : 5.5;
      e.staggerAng = hitAng;
      this.addScore(25, 'Strike', true);
      this.dn(e.x, e.y - 8, 8, 0);
      addPosture(e, e.k === 'boss' ? 10 : 13);
      this.spawnSpark(e.x, e.y - 28, 7, '#ffe7b0', 5, 14, 1.5);
      this.spawnBlood(e.x, e.y - 26, 4);
      this.hitstop = Math.max(this.hitstop, 1);
      audio.hit();
      if (this.mode === 'tutorial') this.tutorial.onEvent('strike', 1, this, audio);
      if (e.hp <= 0) {
        if (e.k === 'boss') {
          e.hp = 1;
          e.po = 100;
        } else {
          this.lethalHit(e, audio);
          return;
        }
      }
      this.checkStagger(e, audio);
    });
    if (hitAny) this.S.hits++;
    this.checkBossPhase(audio);
  }

  /* ------------------------------------------------------------------ */
  /* Enemy attack lands                                                  */
  /* ------------------------------------------------------------------ */
  enemyStrike(e, P, audio){
    const hb = enemyHitbox(e);
    const hit = hitTest(P.x, P.y, hb);
    const atkInfo = ATK[e.at] || ATK.std;
    e.st = AI_STATE.RECOVERY;
    e.tm = Math.max(atkInfo.rec || 28, e.rec || 28);
    e.lastAttack = e.at;
    e.contact = 6;
    e.wa = e.lk;
    this.spawnSpark(
      e.x + Math.cos(e.lk) * 46, e.y + Math.sin(e.lk) * 46,
      6, e.at === 'thr' ? '#ff9a7a' : e.at === 'swp' ? '#ffd08a' : e.at === 'grab' ? '#d9a0f0' : '#d2d8e2',
      3.8, 11, 1.4
    );
    if (!hit) return;

    // 1. Dodge i-frames — Pierce Counter a crimson thrust by dodging toward it.
    if (P.iv > 0) {
      if (e.at === 'thr') {
        const tx = e.x - P.x, ty = e.y - P.y;
        const tl = Math.hypot(tx, ty) || 1;
        if ((P.dx * tx + P.dy * ty) / tl > THRUST_COUNTER_DOT) {
          addPosture(e, 48);
          this.S.cn++;
          this.addScore(220, 'Pierce Counter', true);
          P.em = Math.min(6, P.em + 1);
          e.staggerKick = 7;
          e.staggerAng = Math.atan2(e.y - P.y, e.x - P.x);
          this.spawnSpark(e.x, e.y - 26, 22, '#ff9a7a', 6.8, 22, 1.9);
          this.spawnText(P.x, P.y - 68, 'Pierce Counter', '#fff2b0', 64);
          this.screenShake(8);
          this.hitstop = Math.max(this.hitstop, 5);
          this.camera.punch = Math.max(this.camera.punch, 0.025);
          audio.perfect();
          if (this.S.cn + this.S.hops >= 3) this.tryUnlockAchievement('blade_dancer', audio);
          if (this.mode === 'tutorial') this.tutorial.onEvent('counter', 1, this, audio);
          this.checkStagger(e, audio);
          return;
        }
      }
      this.spawnText(P.x, P.y - 62, 'Evaded', '#cbd3e0', 32);
      return;
    }

    // 2. Hop over amber sweeps.
    if (P.hop > 0 && e.at === 'swp') {
      addPosture(e, 30);
      this.S.hops++;
      this.addScore(120, 'Hop Over', true);
      this.spawnText(P.x, P.y - 68, 'Hop Over', '#ffd98a', 48);
      this.spawnSpark(P.x, P.y - 20, 14, '#ffe7b0', 4.8, 16, 1.6);
      this.hitstop = Math.max(this.hitstop, 2);
      if (this.S.cn + this.S.hops >= 3) this.tryUnlockAchievement('blade_dancer', audio);
      if (this.mode === 'tutorial') this.tutorial.onEvent('hop', 1, this, audio);
      this.checkStagger(e, audio);
      return;
    }

    // 3. Grab: cannot be deflected or blocked.
    if (e.at === 'grab') {
      this.damagePlayer(atkInfo.dmg, atkInfo.po, audio);
      this.spawnText(P.x, P.y - 72, 'Seized', '#d9a0f0', 48);
      return;
    }

    // 4. Deflect / block. The player must face the attacker to deflect it.
    const ex = e.x - P.x, ey = e.y - P.y;
    const el = Math.hypot(ex, ey) || 1;
    const facingFoe = (Math.cos(P.fa) * ex + Math.sin(P.fa) * ey) / el > 0.15;
    if (P.def > 0 && facingFoe) {
      const pf = isPerfectDeflect(P.def);
      P.def = 0; // consume the active window on contact
      P.defFail = 0;
      this.S.df++;
      addPosture(e, pf ? 34 : 18);
      if (pf) {
        this.S.pf++;
        this.perfectStreak++;
        if (this.perfectStreak > this.bestPerfectStreak) {
          this.bestPerfectStreak = this.perfectStreak;
        }
        if (this.perfectStreak >= 3) this.tryUnlockAchievement('perfect_rhythm', audio);
        this.addScore(150, 'Perfect Deflect', true);
        P.em = Math.min(6, P.em + 1);
        P.po = Math.max(0, P.po - 6);
        e.staggerKick = 5;
        e.staggerAng = Math.atan2(e.y - P.y, e.x - P.x);
        this.spawnText(P.x, P.y - 70, 'Perfect Deflect', '#fff2b0', 54);
        this.screenShake(8);
        this.hitstop = Math.max(this.hitstop, 5);
        this.camera.punch = Math.max(this.camera.punch, 0.032);
        this.spawnSpark((P.x + e.x) / 2, (P.y + e.y) / 2 - 22, 30, '#ffe7b0', 8.5, 22, 1.9);
        this.spawnFlash(4);
        audio.perfect();
      } else {
        this.perfectStreak = 0;
        this.addScore(60, 'Deflect', true);
        this.spawnText(P.x, P.y - 64, 'Deflect', '#d2e1ff', 38);
        this.screenShake(5);
        this.hitstop = Math.max(this.hitstop, 2);
        this.camera.punch = Math.max(this.camera.punch, 0.018);
        this.spawnSpark((P.x + e.x) / 2, (P.y + e.y) / 2 - 22, 16, '#d2e1ff', 6, 16, 1.6);
        audio.deflect();
      }
      if (this.mode === 'tutorial') this.tutorial.onEvent('deflect', 1, this, audio);
      this.checkStagger(e, audio);
      return;
    }

    if (P.gd && P.defFail <= 0) {
      this.perfectStreak = 0;
      this.damagePlayer(atkInfo.dmg * 0.28, atkInfo.po * 0.52, audio);
      this.spawnSpark(P.x, P.y - 24, 9, '#d2e1ff', 4, 14, 1.4);
      this.spawnText(P.x, P.y - 66, 'Guarded', '#b9c8e0', 36);
      audio.block();
      return;
    }

    // 5. Clean hit (extra sting if caught in failed-deflect recovery)
    this.damagePlayer(atkInfo.dmg, atkInfo.po * 0.55, audio);
  }

  /* ------------------------------------------------------------------ */
  /* Enemy AI                                                            */
  /* ------------------------------------------------------------------ */
  enemyCooldown(e){
    let cd = { foot: 58, lance: 64, reav: 74, revenant: 62, boss: 64 }[e.k] || 70;
    if (e.scriptMode && e.scriptMode !== 'passive') return 42;
    if (e.k === 'boss' && e.phase === 2) cd *= 0.62;
    return cd + Math.random() * 40;
  }

  startEnemyAttack(e, P, at, audio, duOverride){
    let du = duOverride || ATK[at].du;
    if (!duOverride && e.k === 'boss' && e.phase === 2) du = Math.round(du * 0.86);
    e.st = AI_STATE.TELEGRAPH;
    e.at = at;
    e.tm = 0;
    e.du = du;
    e.lk = Math.atan2(P.y - e.y, P.x - e.x);
    e.wa = e.lk;
    e.cd = this.enemyCooldown(e);
    if (ATK[at].pe) this.perilousCd = 165;
    const pan = Math.max(-0.85, Math.min(0.85, (e.x - P.x) / 520));
    audio.danger(at, pan);
    // Phase-2 Matsuri seeds fire under the player during heavy tells.
    if (e.k === 'boss' && e.phase === 2 && (at === 'swp' || at === 'grab') && this.hazards.length < 6) {
      this.addFire(P.x + (Math.random() - 0.5) * 120, P.y + (Math.random() - 0.5) * 120, 74, 58, 220);
    }
  }

  updateEnemy(e, P, audio){
    if (e.contact > 0) e.contact--;
    if (e.dead) {
      if (e.deathT > 0) e.deathT--;
      if (e.reviveT > 0) {
        e.reviveT--;
        if (e.reviveT % 12 === 0) {
          this.spawnSpark(e.x + (Math.random() - 0.5) * 24, e.y - 30, 3, '#8ff2e6', 2, 20, 1.4);
        }
        if (e.reviveT <= 0) this.reviveRevenant(e, audio);
      }
      return;
    }

    e.animT++;
    if (e.flash > 0) e.flash--;
    if (e.poRegenDelay > 0) e.poRegenDelay--;

    // Micro knockback stagger reaction when struck
    if (e.staggerKick > 0.2) {
      e.x += Math.cos(e.staggerAng) * e.staggerKick;
      e.y += Math.sin(e.staggerAng) * e.staggerKick;
      e.staggerKick *= 0.68;
    } else {
      e.staggerKick = 0;
    }

    const dx = P.x - e.x, dy = P.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const toP = Math.atan2(dy, dx);
    e.moving = false;

    // ---- Staggered: open for a deathblow ----
    if (e.st === AI_STATE.STAGGER) {
      e.tm--;
      e.wa = e.lk;
      e.po = 100;
      if (e.tm <= 0) { e.st = AI_STATE.IDLE; e.po = 0; e.cd = 45; }
      return;
    }

    // ---- Recovering after a swing ----
    if (e.st === AI_STATE.RECOVERY) {
      e.tm--;
      e.wa = e.lk;
      if (e.tm <= 0) {
        if (e.doubleSweep && P.hp > 0) {
          e.doubleSweep = false;
          this.spawnText(e.x, e.y - 102, 'Second Wave', '#ffbe6a', 42);
          this.startEnemyAttack(e, P, 'swp', audio, 42);
          return;
        }
        if (e.combo > 0 && P.hp > 0) {
          e.combo--;
          this.startEnemyAttack(e, P, 'std', audio, 28);
          return;
        }
        e.st = AI_STATE.IDLE;
        e.cd = this.enemyCooldown(e);
      }
      return;
    }

    // ---- Telegraphing: the decal fills and the pose is held ----
    if (e.st === AI_STATE.TELEGRAPH) {
      e.tm++;
      const pct = Math.min(1, e.tm / e.du);
      const track = e.at === 'swp' ? 0.56 : 0.50;
      if (e.tm < e.du * track) e.lk = toP;
      e.fa = e.lk;
      e.wa = e.lk + (1 - pct) * 2.0 * (e.at === 'swp' ? 1 : -1);
      if (e.tm >= e.du) this.enemyStrike(e, P, audio);
      return;
    }

    // ---- Passive tutorial sparring enemy ----
    if (e.scriptMode === 'passive') {
      e.fa = toP; e.lk = toP; e.wa = toP;
      if (d > 140) {
        e.x += dx / d * e.s * 0.7;
        e.y += dy / d * e.s * 0.7;
        e.moving = true;
        e.st = AI_STATE.APPROACH;
      } else {
        e.st = AI_STATE.IDLE;
      }
      return;
    }

    // ---- Posture recovery (paused briefly after taking posture damage) ----
    if (e.po > 0 && e.poRegenDelay <= 0) {
      e.po = Math.max(0, e.po - (e.poRegen || 0.09));
    }

    // ---- Approach / Position (orbit) ----
    e.strafeT--;
    if (e.strafeT <= 0) {
      e.strafe *= -1;
      e.strafeT = 60 + Math.random() * 100;
    }
    let want = e.rg;
    if (e.k === 'lance') want = 148 + Math.sin(e.animT * 0.03 + e.ph) * 20;
    else if (e.k === 'revenant') want = 110 + Math.sin(e.animT * 0.04 + e.ph) * 18;
    else if (e.k === 'boss') want = 116;

    if (d > want + 22) {
      e.x += dx / d * e.s;
      e.y += dy / d * e.s;
      e.moving = true;
      e.st = AI_STATE.APPROACH;
    } else if (d < want - 44) {
      e.x -= dx / d * e.s * 0.65;
      e.y -= dy / d * e.s * 0.65;
      e.moving = true;
      e.st = AI_STATE.POSITION;
    } else {
      const sa = toP + Math.PI / 2 * e.strafe;
      e.x += Math.cos(sa) * e.s * 0.36;
      e.y += Math.sin(sa) * e.s * 0.36;
      e.moving = true;
      e.st = AI_STATE.POSITION;
    }
    e.fa = toP;
    e.lk = toP;
    e.wa = toP;
    e.cd--;

    // Scripted tutorial enemy attack patterns
    if (e.scriptMode && e.cd <= 0 && d < want + 60 && P.hp > 0) {
      const forced = e.scriptMode === 'thr_only' ? 'thr' : (e.scriptMode === 'swp_only' ? 'swp' : 'std');
      this.startEnemyAttack(e, P, forced, audio);
      return;
    }

    // Attack-token budget: at most 2 enemies attacking at once.
    const busy = this.enemies.filter(o => !o.dead && (o.st === AI_STATE.TELEGRAPH || o.st === AI_STATE.RECOVERY)).length;
    if (e.cd <= 0 && d < want + 46 && busy < 2 && P.hp > 0 && this.waveTimer <= 0) {
      const q = Math.random();
      const p2 = e.k === 'boss' && e.phase === 2;
      let at = 'std';
      let combo = 0;
      let doubleSweep = false;

      if (e.k === 'lance') {
        if (q < 0.60) at = 'thr';
      } else if (e.k === 'reav') {
        if (q < 0.56) at = 'swp';
        else if (q < 0.68) at = 'grab';
      } else if (e.k === 'revenant') {
        if (q < 0.40) at = 'thr';
      } else if (e.k === 'foot') {
        if (q < 0.24) combo = 1;
      } else if (e.k === 'boss') {
        if (q < 0.26) at = 'thr';
        else if (q < 0.54) { at = 'swp'; doubleSweep = p2 && Math.random() < 0.5; }
        else if (q < 0.70 && p2) at = 'grab';
        else if (q < 0.88) combo = p2 ? 2 : 1;
      }

      // Only one perilous tell may be active at a time.
      if (ATK[at].pe && this.perilousCd > 0) {
        at = 'std';
        doubleSweep = false;
      }
      e.combo = combo;
      e.doubleSweep = doubleSweep;
      this.startEnemyAttack(e, P, at, audio);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Effects-only tick (used while the end screen lingers)               */
  /* ------------------------------------------------------------------ */
  updateFxOnly(){
    this.particles = this.particles.filter(p => p.update());
    this.texts = this.texts.filter(t => t.update());
    this.damageNumbers = this.damageNumbers.filter(d => {
      d.life++;
      d.offset -= 0.55;
      return d.life < d.maxLife;
    });
    if (!SET.reducedMotion) {
      this.leaves.forEach(l => {
        l.y += l.vy;
        l.x += l.vx + Math.sin(l.y * 0.02 + l.r) * 0.5;
        l.r += l.rv;
        if (l.y > this.h + 14) { l.y = -12; l.x = Math.random() * (this.w + 200); }
        if (l.x < -24) { l.x = this.w + 12; }
      });
    }
    // Achievement toast queue
    if (this.achToastT > 0) {
      this.achToastT--;
      if (this.achToastT <= 0) this.achToast = null;
    } else if (this.achQueue.length > 0) {
      this.achToast = this.achQueue.shift();
      this.achToastT = 210;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Main update                                                         */
  /* ------------------------------------------------------------------ */
  update(input, audio){
    if (this.paused) return;

    if (this.state !== 'PLAYING') {
      this.endT++;
      if (this.shake > 0.15) this.shake *= 0.86; else this.shake = 0;
      if (this.flash > 0) this.flash--;
      this.updateFxOnly();
      this.camera.punch *= 0.88;
      return;
    }

    if (this.hitstop > 0) { this.hitstop--; return false; }

    const P = this.player;
    const cam = this.camera;

    if (this.perilousCd > 0) this.perilousCd--;
    if (this.shake > 0.15) this.shake *= 0.86; else this.shake = 0;
    if (this.flash > 0) this.flash--;
    if (this.msgT > 0) this.msgT--;
    if (this.subT > 0) this.subT--;
    if (P.flash > 0) P.flash--;
    if (P.revFx > 0) P.revFx--;
    if (P.finishFx > 0) P.finishFx--;
    if (this.reviveFx > 0) this.reviveFx--;
    if (this.lastScoreT > 0) this.lastScoreT--;
    this.lowHpTint = P.hp < 30 ? Math.min(1, this.lowHpTint + 0.02) : Math.max(0, this.lowHpTint - 0.02);
    this.t++;
    if (this.mode === 'standard') this.S.t++;
    P.animT++;
    P.moving = false;

    // Decrement all action / timing windows cleanly each frame
    if (P.tapCd > 0) P.tapCd--;
    if (P.defLock > 0) P.defLock--;
    if (P.defFail > 0) P.defFail--;
    if (P.atkCd > 0) P.atkCd--;
    if (P.shockFx > 0) P.shockFx--;
    if (P.iv > 0) P.iv--;
    if (P.ab > 0) P.ab--;
    if (P.poRegenDelay > 0) P.poRegenDelay--;
    if (P.def > 0) {
      P.def--;
      if (P.def === 0) P.defFail = 6; // slight recovery window if deflect whiffed
    }

    // ---- mouse aim ----
    const wmx = cam.x + (input.mx - this.w / 2) / cam.z;
    const wmy = cam.y + (input.my - this.h / 2) / (cam.z * cam.ky);
    const keyboardAim = input.aim?.();
    if (keyboardAim !== undefined) P.fa = keyboardAim;
    else if (input.mouseAim !== false) P.fa = Math.atan2(wmy - P.y, wmx - P.x);

    // ---- remappable movement intent ----
    const mxv = (input.actionDown('right') ? 1 : 0) - (input.actionDown('left') ? 1 : 0);
    const myv = (input.actionDown('down') ? 1 : 0) - (input.actionDown('up') ? 1 : 0);
    const ml = Math.hypot(mxv, myv);
    const ix = ml ? mxv / ml : 0;
    const iy = ml ? myv / ml : 0;

    // ---- player ----
    if (P.stun > 0) {
      P.stun--;
      P.vx *= 0.72;
      P.vy *= 0.72;
      P.x += P.vx;
      P.y += P.vy;
      if (P.stun === 0) this.spawnText(P.x, P.y - 68, 'Recovered', '#d2e1ff', 34);
    } else {
      // dodge-step
      if (input.actionPressed('dodge') && P.dd <= 0) {
        P.dx = ml ? ix : Math.cos(P.fa);
        P.dy = ml ? iy : Math.sin(P.fa);
        P.dd = 14;
        P.iv = 10;
        P.at = 0; // responsive dodge-cancel out of idle/recovery
        P.atPhase = 'idle';
        this.S.dg++;
        audio.dodge();
        if (this.mode === 'tutorial') this.tutorial.onEvent('dodge', 1, this, audio);
        this.spawnDust(P.x, P.y, -P.dx * 1.6, -P.dy * 1.6, 7);
      }

      // hop — clears amber sweeps
      if (input.actionPressed('hop') && P.hop <= 0 && P.dd <= 0) {
        P.hop = 22;
        audio.hop();
      }

      // deflect tap (hold to guard)
      if (input.btnPressed(2) || input.actionPressed('guard')) {
        if (P.defLock > 0) {
          this.spawnText(P.x, P.y - 64, 'Guard Jammed', '#b9ad97', 24);
        } else {
          if (P.tapCd <= 0) { P.tapCd = DEFLECT_SPAM_WINDOW; P.tapN = 0; }
          P.tapN++;
          if (P.tapN > DEFLECT_SPAM_MAX) {
            P.defLock = DEFLECT_JAM_FRAMES;
            P.def = 0;
            this.spawnText(P.x, P.y - 64, 'Guard Jammed', '#ff8a70', 36);
            if (audio.deny) audio.deny();
          } else {
            P.def = DEFLECT_WINDOW;
            P.at = 0; // responsive deflect-cancel for Sekiro-feel precision
            P.atPhase = 'idle';
            audio.clash();
          }
        }
      }
      P.gd = (input.btnDown(2) || input.actionDown('guard')) && P.defLock <= 0 ? 1 : 0;

      // Q — Spirit Shockwave (2 emblems)
      if (input.actionPressed('shock')) {
        this.triggerShockwave(audio);
      }

      // attack buffer + hold-to-repeat
      if (input.btnPressed(0) || input.actionPressed('strike')) P.ab = 10;
      if ((P.ab > 0 || input.btnDown(0) || input.actionDown('strike')) && P.at <= 0 && P.atkCd <= 0 && P.dd <= 0 && !P.gd) {
        P.at = SWING_TOTAL_FRAMES;
        P.atMax = SWING_TOTAL_FRAMES;
        P.atPhase = 'startup';
        P.swingId++;
        P.hitIds.clear();
        P.ab = 0;
        audio.swing();
      }

      // movement with smooth acceleration & stopping
      if (P.dd > 0) {
        P.vx = P.dx * 5.2;
        P.vy = P.dy * 5.2;
        P.x += P.vx;
        P.y += P.vy;
        P.dd--;
      } else {
        const sp = 2.8 * SET.moveSpeed * (P.gd ? 0.55 : 1) * (P.at > 0 ? 0.42 : 1);
        const tvx = ix * sp;
        const tvy = iy * sp;
        const accel = ml ? 0.36 : 0.28;
        P.vx += (tvx - P.vx) * accel;
        P.vy += (tvy - P.vy) * accel;
        const spd = Math.hypot(P.vx, P.vy);
        if (ml || spd > 0.08) {
          P.x += P.vx;
          P.y += P.vy;
          if (ml) {
            P.moving = true;
            P.ph += spd;
            P.moveDustT += spd;
            if (P.moveDustT >= 24) {
              P.moveDustT -= 24;
              audio.footstep?.();
              this.spawnDust(P.x, P.y, -ix * 0.5, -iy * 0.5, 2);
            }
            if (this.mode === 'tutorial') this.tutorial.onEvent('move', spd, this, audio);
          }
        } else {
          P.vx = 0;
          P.vy = 0;
        }
      }

      // swing startup / active / recovery progression
      if (P.at > 0) {
        const total = P.atMax || SWING_TOTAL_FRAMES;
        const progress = 1 - P.at / total;
        P.wa = P.fa - 1.25 + progress * 2.5;
        P.at--;
        if (P.at > SWING_ACTIVE_FRAME) {
          P.atPhase = 'startup';
        } else if (P.at === SWING_ACTIVE_FRAME) {
          P.atPhase = 'active';
          // Subtle directional lunge forward on strike
          P.x += Math.cos(P.fa) * 4.5;
          P.y += Math.sin(P.fa) * 4.5;
          this.playerStrike(P, audio);
          P.atkCd = 7;
        } else {
          P.atPhase = 'recovery';
        }
        if (P.at === 0) {
          P.atPhase = 'idle';
          if (P.shock) P.shock = false;
        }
      }
    }

    // hop physics
    if (P.hop > 0) {
      P.hop--;
      P.lift = Math.sin(P.hop / 22 * Math.PI) * 40;
      if (P.hop === 0) {
        P.lift = 0;
        audio.hopLand();
        this.spawnDust(P.x, P.y, 0, 0, 6);
      }
    } else {
      P.lift = 0;
    }

    // posture regeneration (paused briefly after impact)
    if (P.po > 0 && P.poRegenDelay <= 0) {
      const regen = (P.gd ? 0.11 : 0.24) * (P.hp < 40 ? 0.55 : 1);
      P.po = Math.max(0, P.po - regen);
    }

    // arena bound
    const pr = Math.hypot(P.x, P.y);
    if (pr > ARENA_R) { P.x *= ARENA_R / pr; P.y *= ARENA_R / pr; }

    // ---- enemies ----
    this.enemies.forEach(e => {
      const { x, y } = e;
      this.updateEnemy(e, P, audio);
      if (e.moving) e.walkDistance += Math.hypot(e.x - x, e.y - y);
    });

    // separation + bounds
    const list = this.enemies.filter(e => !e.dead);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        let sx = b.x - a.x, sy = b.y - a.y;
        const sd = Math.hypot(sx, sy) || 1;
        const minD = 46 + 12 * ((a.sc - 1) + (b.sc - 1));
        if (sd < minD) {
          const push = (minD - sd) * 0.35;
          sx /= sd; sy /= sd;
          a.x -= sx * push; a.y -= sy * push;
          b.x += sx * push; b.y += sy * push;
        }
      }
      let pdx = a.x - P.x, pdy = a.y - P.y;
      const pd = Math.hypot(pdx, pdy) || 1;
      const minP = a.k === 'boss' ? 40 : 30;
      if (pd < minP && a.st !== AI_STATE.STAGGER && a.st !== AI_STATE.RECOVERY) {
        a.x += pdx / pd * (minP - pd) * 0.5;
        a.y += pdy / pd * (minP - pd) * 0.5;
      }
      const rad = Math.hypot(a.x, a.y);
      if (rad > ENEMY_R) { a.x *= ENEMY_R / rad; a.y *= ENEMY_R / rad; }
    }

    // fire hazards
    this.updateHazards(P, audio);

    // drop enemies only after their death fade animation finishes (reviving revenants stay)
    this.enemies = this.enemies.filter(e => !(e.dead && e.reviveT <= 0 && e.deathT <= 0));

    // effects
    this.updateFxOnly();

    // boss phase transition
    if (this.mode === 'standard' || this.mode === 'practice') {
      this.checkBossPhase(audio);
    }

    // ---- tutorial tick ----
    if (this.mode === 'tutorial') {
      this.tutorial.tick(this, audio);
    }

    // ---- practice mode respawn ----
    if (this.mode === 'practice') {
      if (P.hp <= 15) {
        P.hp = P.maxHp;
        P.po = 0;
        P.stun = 0;
        this.spawnText(P.x, P.y - 72, 'Restored', '#ffd98a', 40);
      }
      if (this.enemies.filter(e => !e.dead || e.reviveT > 0).length === 0) {
        if (this.waveTimer === 0) this.waveTimer = 75;
        this.waveTimer--;
        if (this.waveTimer <= 0) {
          this.waveTimer = 0;
          this.spawnPracticeEnemy(this.practiceKind);
        }
      } else {
        this.waveTimer = 0;
      }
    }

    // ---- standard wave progression ----
    if (this.mode === 'standard') {
      if (this.victoryDelay > 0) {
        this.victoryDelay--;
        if (this.victoryDelay <= 0) {
          this.nextWave(audio);
        }
      } else {
        const remaining = this.enemies.filter(e => !e.dead || e.reviveT > 0).length;
        if (remaining === 0 && this.state === 'PLAYING') {
          if (this.waveTimer === 0) this.waveTimer = 100;
          this.waveTimer--;
          if (this.waveTimer <= 0) {
            this.waveTimer = 0;
            this.nextWave(audio);
          }
        } else {
          this.waveTimer = 0;
        }
      }
    }

    // ---- death & Ember Return ----
    if (P.hp <= 0 && this.state === 'PLAYING') {
      if (this.mode === 'tutorial' || this.mode === 'practice') {
        P.hp = P.maxHp;
        P.po = 0;
        P.stun = 0;
        P.iv = 45;
        this.spawnText(P.x, P.y - 72, 'Ember Restored', '#ffd98a', 50);
      } else if (P.rev > 0) {
        P.rev--;
        P.hp = 50;
        P.po = 0;
        P.stun = 0;
        P.iv = 60;
        P.at = 0;
        P.atPhase = 'idle';
        P.ab = 0;
        P.dd = 0;
        P.hop = 0;
        P.lift = 0;
        P.def = 0;
        P.defFail = 0;
        P.gd = 0;
        P.revFx = 70;
        this.reviveFx = 70;
        this.spawnText(P.x, P.y - 80, 'Ember Return', '#ffd98a', 98);
        this.spawnSpark(P.x, P.y - 26, 44, '#ffbe6a', 8, 30, 2.2);
        this.spawnFlash(10);
        this.screenShake(16);
        audio.revive();
        this.enemies.forEach(e => {
          if (e.dead) return;
          const ddx = e.x - P.x, ddy = e.y - P.y;
          const dl = Math.hypot(ddx, ddy) || 1;
          e.x += ddx / dl * 140;
          e.y += ddy / dl * 140;
          if (e.st !== AI_STATE.STAGGER) { e.st = AI_STATE.RECOVERY; e.tm = 55; e.at = ''; }
          e.combo = 0;
          e.doubleSweep = false;
        });
        this.hazards = [];
      } else {
        P.hp = 0;
        this.finalizeEnd('GAMEOVER', audio);
      }
    }

    cam.update(P, this.enemies, input, this.w, this.h);
  }
}
