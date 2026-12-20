/**
 * Hollow Meridian — world simulation.
 *
 * Owns the 4-wave encounter, enemy AI, attack-token budget, posture /
 * deflect / perilous-attack rules, boss phases, fire hazards, camera state
 * machine, particles, floating text, damage numbers and run statistics.
 */
import { SET } from './settings.js';
import { Player, Enemy, Particle, FloatingText, TYPES, ATK } from './entities.js';
import { enemyHitbox, hitTest, playerHitbox, pointInArc, addPosture } from './combat.js';

const PI2 = Math.PI * 2;
export const MAX_WAVES = 4;

/* Wave line-up: footmen → lancer → revenant & reaver → Matsuri. */
const WAVES = [
  ['foot', 'foot'],
  ['foot', 'lance'],
  ['revenant', 'reav'],
  ['boss']
];

const WAVE_SUBS = [
  'Ashen footmen bar the path',
  'A hook-spear lancer joins the hunt',
  'The lantern revenant wakes',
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

    // Hysteresis: hold a new state for a number of frames before committing.
    if (want !== this.state) {
      this.blend++;
      const need = want === 'd' ? 26 : 70;
      if (this.blend >= need) { this.state = want; this.blend = 0; }
    } else {
      this.blend = 0;
    }

    const zoom = SET.zoom;
    const base = { o: 0.92, s: 1.04, d: 1.36 }[this.state];
    const tz = zoom * base * (1 + this.punch);
    const tk = { o: 0.72, s: 0.68, d: 0.60 }[this.state];
    this.z += (tz - this.z) * 0.055;
    this.ky += (tk - this.ky) * 0.055;
    this.punch *= 0.82;
    if (this.punch < 0.002) this.punch = 0;

    // Focus point: bias toward the duel partner, plus gentle cursor look-ahead.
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
      const lookX = (((input && input.mx) || w / 2) - w / 2) / this.z * 0.12;
      const lookY = (((input && input.my) || h / 2) - h / 2) / (this.z * this.ky) * 0.12;
      bx += Math.max(-55, Math.min(55, lookX));
      by += Math.max(-45, Math.min(45, lookY));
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
    this.player = new Player();
    this.enemies = [];
    this.particles = [];
    this.texts = [];
    this.damageNumbers = [];
    this.hazards = [];
    this.leaves = [];
    this.camera = new Camera();
    this.reset();
  }

  reset(){
    this.player = new Player();
    this.enemies = [];
    this.particles = [];
    this.texts = [];
    this.damageNumbers = [];
    this.hazards = [];
    this.camera = new Camera();
    this.state = 'PLAYING';
    this.wave = 0;
    this.waveTimer = 0;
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
    this.reviveFx = 0;
    this.dying = false;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.bestScore = this.loadBestScore();
    this.isNewBest = false;
    this.lastScoreGain = 0;
    this.lastScoreLabel = '';
    this.lastScoreT = 0;

    this.S = { t: 0, df: 0, pf: 0, db: 0, hits: 0, swings: 0, taken: 0, dg: 0, cn: 0 };

    // screen-space falling maple leaves
    this.leaves = [];
    for (let i = 0; i < 46; i++) {
      this.leaves.push({
        x: Math.random() * (this.w + 100),
        y: Math.random() * (this.h + 40),
        vy: 0.7 + Math.random() * 1.3,
        vx: -0.5 - Math.random() * 0.9,
        r: Math.random() * 6,
        rv: (Math.random() - 0.5) * 0.1,
        s: 3 + Math.random() * 3.4,
        c: ['#b5321f', '#d9632a', '#e39a35', '#8f2318'][i % 4]
      });
    }

    this.spawn(0);
  }

  /* ------------------------------------------------------------------ */
  /* Spawning & waves                                                    */
  /* ------------------------------------------------------------------ */
  spawn(index){
    const defs = WAVES[index];
    const P = this.player;
    this.enemies = defs.map((kind, i) => {
      let x, y;
      if (kind === 'boss') {
        x = 0; y = -188;
      } else {
        const n = defs.length;
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * (n > 1 ? 1.05 : 0) + (Math.random() - 0.5) * 0.2;
        const dist = 268 + i * 24;
        x = Math.cos(a) * dist;
        y = Math.sin(a) * dist - 20;
      }
      const e = new Enemy(kind, x, y);
      const toP = Math.atan2(P.y - y, P.x - x);
      e.lk = toP; e.fa = toP; e.wa = toP;
      if (kind === 'boss') { e.cd = 74; e.animT = 0; }
      return e;
    });
    this.hazards = [];
    this.waveTimer = 0;
    this.msg = index === 3 ? 'Matsuri, the Lantern Duelist' : `Wave ${index + 1} of ${MAX_WAVES}`;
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
    this.addScore(400, 'Wave Cleared', false);
    this.wave++;
    if (this.wave >= WAVES.length) {
      this.addScore(500, 'Victory Bonus', false);
      this.state = 'VICTORY';
      this.endT = 0;
      this.hazards = [];
      this.waveTimer = 0;
      this.screenShake(10);
      this.spawnFlash(8);
      audio.victory();
      return;
    }
    const P = this.player;
    P.hp = Math.min(P.maxHp, P.hp + 30);
    P.po = Math.max(0, P.po - 30);
    this.waveTimer = 0;
    this.spawn(this.wave);
    audio.waveStart();
    if (this.wave === 3) audio.bossAppear();
  }

  /* ------------------------------------------------------------------ */
  /* Scoring & combo streak                                              */
  /* ------------------------------------------------------------------ */
  loadBestScore(){
    try {
      return Number(localStorage.getItem('hm_best_score')) || 0;
    } catch (e) {
      return 0;
    }
  }

  addScore(base, label = '', incCombo = true){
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

  /* ------------------------------------------------------------------ */
  /* FX helpers                                                          */
  /* ------------------------------------------------------------------ */
  dn(x, y, v, isHit){
    this.damageNumbers.push({ x, y, v, life: 0, maxLife: 42, h: isHit ? 1 : 0, offset: 0 });
  }

  spawnSpark(x, y, n, color, speed = 5, life = 14, size = 1.4){
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI2;
      const v = speed * (0.35 + Math.random());
      this.particles.push(new Particle(
        x + (Math.random() - 0.5) * 8, y + (Math.random() - 0.5) * 6,
        'spark', color, life + Math.random() * 10,
        Math.cos(a) * v, Math.sin(a) * v, 0.8 + Math.random() * 3, size * (0.7 + Math.random() * 0.6)
      ));
    }
  }

  spawnBlood(x, y, n){
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI2;
      const v = 1 + Math.random() * 3.6;
      this.particles.push(new Particle(
        x, y, 'blood', Math.random() < 0.3 ? '#d8342a' : '#9c1f18',
        18 + Math.random() * 16,
        Math.cos(a) * v, Math.sin(a) * v, 1.2 + Math.random() * 3.6,
        1.4 + Math.random() * 1.6
      ));
    }
  }

  spawnText(x, y, text, color, life = 55){
    this.texts.push(new FloatingText(x, y, text, color, life));
  }

  screenShake(n){ this.shake = Math.max(this.shake, n); }
  spawnFlash(n){ this.flash = Math.max(this.flash, n); }

  /* ------------------------------------------------------------------ */
  /* Boss hazards (lantern fire)                                         */
  /* ------------------------------------------------------------------ */
  addFire(x, y, r, warn, life){
    const rad = Math.hypot(x, y);
    if (rad > 465) { x *= 465 / rad; y *= 465 / rad; }
    this.hazards.push({ x, y, r, warn, life, t: 0, hurtCd: 0 });
  }

  updateHazards(P, audio){
    if (!this.hazards.length) return;
    for (const h of this.hazards) {
      h.t++;
      if (h.hurtCd > 0) h.hurtCd--;
      if (h.t === h.warn + 1) {
        this.spawnSpark(h.x, h.y - 8, 14, '#ff9a4a', 5, 18, 1.6);
        this.screenShake(4);
      }
      const active = h.t > h.warn && h.t < h.warn + h.life;
      if (active) {
        if (h.t % 4 === 0) {
          const a = Math.random() * PI2;
          const d = Math.sqrt(Math.random()) * h.r * 0.9;
          this.particles.push(new Particle(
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
      this.msgSub = 'Matsuri rises — fire walks the arena';
      this.msgT = 130;
      this.subT = 130;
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
    this.kills++;
    const killPts = { foot: 150, lance: 200, reav: 300, revenant: 250, boss: 1500 }[e.k] || 150;
    this.addScore(killPts, e.k === 'boss' ? 'Duelist Slain' : 'Foe Slain', true);
    const P = this.player;
    P.em = Math.min(6, P.em + 1);
    this.spawnSpark(e.x, e.y - 26, 16, '#ffe7b0', 5.5, 20, 1.6);
    if (this.kills % 2 === 0 && P.rev < 3) {
      P.rev++;
      this.spawnText(P.x, P.y - 72, 'Ember Restored', '#ffd98a', 85);
    }
  }

  lethalHit(e){
    // The Lantern Revenant rises once more before staying down.
    if (e.k === 'revenant' && !e.revived) {
      e.revived = true;
      e.dead = true;
      e.st = 'd';
      e.reviveT = 105;
      e.hp = 0;
      e.po = 0;
      this.spawnText(e.x, e.y - 80, 'Lantern Flickers', '#8ff2e6', 88);
      this.spawnSpark(e.x, e.y - 34, 26, '#8ff2e6', 6, 24, 1.8);
      this.screenShake(6);
      return;
    }
    e.dead = true;
    e.hp = 0;
    e.st = 'd';
    this.killEnemy(e);
  }

  reviveRevenant(e, audio){
    e.dead = false;
    e.hp = Math.ceil(e.mhp * 0.55);
    e.po = 0;
    e.st = 'r';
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
    if (e.po >= 100 && e.st !== 's') {
      e.st = 's';
      e.tm = e.k === 'boss' ? 170 : 150;
      e.po = 100;
      e.at = '';
      e.combo = 0;
      this.spawnText(e.x, e.y - (e.k === 'boss' ? 108 : 84), 'Posture Broken', '#ffe7b0', 76);
      this.screenShake(9);
      this.spawnFlash(5);
      audio.postureBreak();
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------ */
  /* Damage                                                              */
  /* ------------------------------------------------------------------ */
  damagePlayer(n, po, audio){
    const P = this.player;
    const mult = (P.stun > 0 ? 2 : 1) * SET.diff;
    const dealt = Math.max(1, Math.round(n * mult));
    P.hp -= dealt;
    this.combo = 0;
    this.S.taken += dealt;
    this.dn(P.x, P.y - 10, dealt, 1);
    P.po = Math.min(100, P.po + po);
    P.flash = 8;
    this.screenShake(8);
    this.spawnBlood(P.x, P.y - 24, 12);
    audio.hurt();
    if (P.po >= 100 && P.stun <= 0) {
      P.stun = 95;
      P.po = 0;
      this.spawnText(P.x, P.y - 78, 'Posture Broken', '#ff6e52', 92);
      this.screenShake(12);
      audio.postureBreak();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Player strike lands (frame 8 of the swing)                          */
  /* ------------------------------------------------------------------ */
  playerStrike(P, audio){
    const shock = P.shock;
    P.shock = false;

    if (shock) {
      P.shockFx = 26;
      this.screenShake(12);
      this.spawnFlash(6);
      this.hitstop = Math.max(this.hitstop, 3);
      this.camera.punch = Math.max(this.camera.punch, 0.02);
      this.spawnSpark(P.x, P.y - 20, 34, '#ffd98a', 8, 24, 2.2);
      audio.shock();
      let hitAny = false;
      this.enemies.slice().forEach(e => {
        if (e.dead || e.st === 'd') return;
        const dx = e.x - P.x, dy = e.y - P.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 210) return;
        hitAny = true;
        e.x += dx / d * 86;
        e.y += dy / d * 86;
        e.hp -= 4;
        this.S.hits += 1;
        this.addScore(40, 'Shockwave', true);
        this.dn(e.x, e.y - 6, 4, 0);
        this.spawnSpark(e.x, e.y - 24, 10, '#ffe7b0', 5, 16, 1.6);
        addPosture(e, 24);
        if (e.hp <= 0) {
          if (e.k === 'boss') { e.hp = 1; e.po = 100; }
          else { this.lethalHit(e); return; }
        }
        this.checkStagger(e, audio);
      });
      if (hitAny) this.screenShake(10);
      return;
    }

    const hb = playerHitbox(P);
    this.enemies.slice().forEach(e => {
      if (e.dead || e.st === 'd') return;
      if (!pointInArc(e.x, e.y, hb)) return;

      // ---- Deathblow on a staggered foe ----
      if (e.st === 's') {
        this.S.db++;
        this.addScore(300, 'Deathblow', true);
        e.pips--;
        this.hitstop = Math.max(this.hitstop, 7);
        this.screenShake(14);
        this.spawnFlash(12);
        this.spawnBlood(e.x, e.y - 26, 46);
        this.spawnSpark(e.x, e.y - 26, 20, '#ffe7b0', 8, 22, 1.8);
        this.spawnText(e.x, e.y - (e.k === 'boss' ? 112 : 88), 'Deathblow', '#ffd98a', 84);
        P.em = Math.min(6, P.em + 1);
        audio.deathblow();
        if (e.pips <= 0) {
          this.lethalHit(e);
        } else {
          e.po = 0;
          e.st = 'r';
          e.tm = 60;
          e.at = '';
          e.combo = 0;
          this.spawnText(e.x, e.y - 104, 'Pip Broken', '#ece5d3', 78);
        }
        return;
      }

      // ---- Normal hit ----
      e.hp -= 8;
      e.flash = 5;
      this.S.hits += 1;
      this.addScore(25, 'Strike', true);
      this.dn(e.x, e.y - 8, 8, 0);
      addPosture(e, e.k === 'boss' ? 9 : 12);
      this.spawnSpark(e.x, e.y - 28, 7, '#ffe7b0', 5, 14, 1.5);
      this.spawnBlood(e.x, e.y - 26, 4);
      this.hitstop = Math.max(this.hitstop, 1);
      audio.hit();
      if (e.hp <= 0) {
        if (e.k === 'boss') {
          e.hp = 1;
          e.po = 100;
        } else {
          this.lethalHit(e);
          return;
        }
      }
      this.checkStagger(e, audio);
    });
    this.checkBossPhase(audio);
  }

  /* ------------------------------------------------------------------ */
  /* Enemy attack lands                                                  */
  /* ------------------------------------------------------------------ */
  enemyStrike(e, P, audio){
    const hb = enemyHitbox(e);
    const hit = hitTest(P.x, P.y, hb);
    e.st = 'r';
    e.tm = 28;
    e.wa = e.lk;
    // weapon arc whoosh
    this.spawnSpark(
      e.x + Math.cos(e.lk) * 46, e.y + Math.sin(e.lk) * 46,
      5, e.at === 'thr' ? '#ff9a7a' : e.at === 'swp' ? '#ffd08a' : e.at === 'grab' ? '#d9a0f0' : '#d2d8e2',
      3.5, 10, 1.3
    );
    if (!hit) return;

    const a = ATK[e.at] || ATK.std;

    // 1. Dodge i-frames — Pierce Counter a crimson thrust by dodging toward it.
    if (P.iv > 0) {
      if (e.at === 'thr') {
        const tx = e.x - P.x, ty = e.y - P.y;
        const tl = Math.hypot(tx, ty) || 1;
        if ((P.dx * tx + P.dy * ty) / tl > 0.35) {
          addPosture(e, 45);
          this.S.cn++;
          this.addScore(220, 'Pierce Counter', true);
          P.em = Math.min(6, P.em + 1);
          this.spawnSpark(e.x, e.y - 26, 20, '#ff9a7a', 6.5, 22, 1.8);
          this.spawnText(P.x, P.y - 68, 'Pierce Counter', '#fff2b0', 64);
          this.screenShake(8);
          this.hitstop = Math.max(this.hitstop, 5);
          this.camera.punch = Math.max(this.camera.punch, 0.022);
          audio.perfect();
          this.checkStagger(e, audio);
          return;
        }
      }
      this.spawnText(P.x, P.y - 62, 'Evaded', '#cbd3e0', 32);
      return;
    }

    // 2. Hop over amber sweeps.
    if (P.hop > 0 && e.at === 'swp') {
      addPosture(e, 28);
      this.addScore(120, 'Hop Over', true);
      this.spawnText(P.x, P.y - 68, 'Hop Over', '#ffd98a', 48);
      this.spawnSpark(P.x, P.y - 20, 12, '#ffe7b0', 4.5, 16, 1.5);
      this.hitstop = Math.max(this.hitstop, 2);
      this.checkStagger(e, audio);
      return;
    }

    // 3. Grab: cannot be deflected or blocked; guard only softens it slightly.
    if (e.at === 'grab') {
      this.damagePlayer(a.dmg * (P.gd ? 0.8 : 1), a.po, audio);
      this.spawnText(P.x, P.y - 72, 'Seized', '#d9a0f0', 48);
      return;
    }

    // 4. Deflect / block.
    if (P.def > 0) {
      const pf = P.def > 7;   // first 5 frames of the 12-frame window
      this.S.df++;
      addPosture(e, pf ? 32 : 18);
      if (pf) {
        this.S.pf++;
        this.addScore(150, 'Perfect Deflect', true);
        P.em = Math.min(6, P.em + 1);
        P.po = Math.max(0, P.po - 4);
        this.spawnText(P.x, P.y - 70, 'Perfect Deflect', '#fff2b0', 54);
        this.screenShake(8);
        this.hitstop = Math.max(this.hitstop, 5);
        this.camera.punch = Math.max(this.camera.punch, 0.032);
        this.spawnSpark((P.x + e.x) / 2, (P.y + e.y) / 2 - 22, 30, '#ffe7b0', 8.5, 22, 1.9);
        this.spawnFlash(4);
        audio.perfect();
      } else {
        this.addScore(60, 'Deflect', true);
        this.spawnText(P.x, P.y - 64, 'Deflect', '#d2e1ff', 38);
        this.screenShake(5);
        this.hitstop = Math.max(this.hitstop, 2);
        this.camera.punch = Math.max(this.camera.punch, 0.018);
        this.spawnSpark((P.x + e.x) / 2, (P.y + e.y) / 2 - 22, 16, '#d2e1ff', 6, 16, 1.6);
        audio.deflect();
      }
      this.checkStagger(e, audio);
      return;
    }

    if (P.gd) {
      this.damagePlayer(a.dmg * 0.3, a.po * 0.55, audio);
      this.spawnSpark(P.x, P.y - 24, 9, '#d2e1ff', 4, 14, 1.4);
      this.spawnText(P.x, P.y - 66, 'Guarded', '#b9c8e0', 36);
      audio.block();
      return;
    }

    // 5. Clean hit.
    this.damagePlayer(a.dmg, a.po * 0.55, audio);
  }

  /* ------------------------------------------------------------------ */
  /* Enemy AI                                                            */
  /* ------------------------------------------------------------------ */
  enemyCooldown(e){
    let cd = { foot: 58, lance: 66, reav: 72, revenant: 62, boss: 66 }[e.k] || 70;
    if (e.k === 'boss' && e.phase === 2) cd *= 0.62;
    return cd + Math.random() * 42;
  }

  startEnemyAttack(e, P, at, audio, duOverride){
    let du = duOverride || ATK[at].du;
    if (!duOverride && e.k === 'boss' && e.phase === 2) du = Math.round(du * 0.86);
    e.st = 't'; e.at = at; e.tm = 0; e.du = du;
    e.lk = Math.atan2(P.y - e.y, P.x - e.x);
    e.wa = e.lk;
    e.cd = this.enemyCooldown(e);
    if (ATK[at].pe) this.perilousCd = 170;
    const pan = Math.max(-0.85, Math.min(0.85, (e.x - P.x) / 520));
    audio.danger(at, pan);
    // Phase-2 Matsuri seeds fire under the player during heavy tells.
    if (e.k === 'boss' && e.phase === 2 && (at === 'swp' || at === 'grab') && this.hazards.length < 6) {
      this.addFire(P.x + (Math.random() - 0.5) * 130, P.y + (Math.random() - 0.5) * 130, 76, 58, 220);
    }
  }

  updateEnemy(e, P, audio){
    if (e.dead) {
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
    const dx = P.x - e.x, dy = P.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const toP = Math.atan2(dy, dx);
    e.moving = false;

    // ---- Staggered: open for a deathblow ----
    if (e.st === 's') {
      e.tm--;
      e.wa = e.lk;
      e.po = 100;
      if (e.tm <= 0) { e.st = 'i'; e.po = 0; e.cd = 45; }
      return;
    }

    // ---- Recovering after a swing ----
    if (e.st === 'r') {
      e.tm--;
      e.wa = e.lk;
      if (e.tm <= 0) {
        if (e.combo > 0 && P.hp > 0) {
          e.combo--;
          this.startEnemyAttack(e, P, 'std', audio, 28);
          return;
        }
        e.st = 'i';
        e.cd = this.enemyCooldown(e);
      }
      return;
    }

    // ---- Telegraphing: the decal fills and the pose is held ----
    if (e.st === 't') {
      e.tm++;
      const pct = Math.min(1, e.tm / e.du);
      const track = e.at === 'swp' ? 0.58 : 0.52;
      if (e.tm < e.du * track) e.lk = toP;
      e.wa = e.lk + (1 - pct) * 2.0 * (e.at === 'swp' ? 1 : -1);
      if (e.tm >= e.du) this.enemyStrike(e, P, audio);
      return;
    }

    // ---- Idle / approach / orbit ----
    if (e.po > 0) e.po = Math.max(0, e.po - (e.k === 'boss' ? 0.05 : 0.09));
    e.strafeT--;
    if (e.strafeT <= 0) {
      e.strafe *= -1;
      e.strafeT = 60 + Math.random() * 100;
    }
    let want = e.rg;
    if (e.k === 'lance') want = 152 + Math.sin(e.animT * 0.03 + e.ph) * 22;
    else if (e.k === 'revenant') want = 110 + Math.sin(e.animT * 0.04 + e.ph) * 18;
    else if (e.k === 'boss') want = 118;

    if (d > want + 22) {
      e.x += dx / d * e.s;
      e.y += dy / d * e.s;
      e.moving = true;
    } else if (d < want - 44) {
      e.x -= dx / d * e.s * 0.65;
      e.y -= dy / d * e.s * 0.65;
      e.moving = true;
    } else {
      const sa = toP + Math.PI / 2 * e.strafe;
      e.x += Math.cos(sa) * e.s * 0.36;
      e.y += Math.sin(sa) * e.s * 0.36;
      e.moving = true;
    }
    e.fa = toP;
    e.lk = toP;
    e.wa = toP;
    e.cd--;

    // Attack-token budget: at most 2 enemies attacking at once.
    const busy = this.enemies.filter(o => !o.dead && (o.st === 't' || o.st === 'r')).length;
    if (e.cd <= 0 && d < want + 44 && busy < 2 && P.hp > 0 && this.waveTimer <= 0) {
      const q = Math.random();
      const p2 = e.k === 'boss' && e.phase === 2;
      let at = 'std';
      let combo = 0;
      if (e.k === 'lance') {
        if (q < 0.58) at = 'thr';
      } else if (e.k === 'reav') {
        if (q < 0.55) at = 'swp';
        else if (q < 0.66) at = 'grab';
      } else if (e.k === 'revenant') {
        if (q < 0.38) at = 'thr';
      } else if (e.k === 'foot') {
        if (q < 0.22) combo = 1;
      } else if (e.k === 'boss') {
        if (q < 0.26) at = 'thr';
        else if (q < 0.52) at = 'swp';
        else if (q < 0.68 && p2) at = 'grab';
        else if (q < 0.86) combo = 2;
      }
      // Only one perilous tell may be active at a time.
      if (ATK[at].pe && this.perilousCd > 0) at = 'std';
      e.combo = combo;
      this.startEnemyAttack(e, P, at, audio);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Effects-only tick (used while the end screen lingers or paused UI)  */
  /* ------------------------------------------------------------------ */
  updateFxOnly(){
    this.particles = this.particles.filter(p => p.update());
    this.texts = this.texts.filter(t => t.update());
    this.damageNumbers = this.damageNumbers.filter(d => {
      d.life++;
      d.offset -= 0.55;
      return d.life < d.maxLife;
    });
    this.leaves.forEach(l => {
      l.y += l.vy;
      l.x += l.vx + Math.sin(l.y * 0.02 + l.r) * 0.5;
      l.r += l.rv;
      if (l.y > this.h + 14) { l.y = -12; l.x = Math.random() * (this.w + 200); }
      if (l.x < -24) { l.x = this.w + 12; }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Main update                                                         */
  /* ------------------------------------------------------------------ */
  update(input, audio){
    if (this.paused) return;

    // End screen: let effects drift, advance the overlay reveal timer.
    if (this.state !== 'PLAYING') {
      this.endT++;
      if (this.shake > 0.15) this.shake *= 0.86; else this.shake = 0;
      if (this.flash > 0) this.flash--;
      this.updateFxOnly();
      this.camera.punch *= 0.88;
      return;
    }

    // Hit-stop: freeze the simulation for a few frames on heavy impacts.
    if (this.hitstop > 0) { this.hitstop--; return; }

    const P = this.player;
    const cam = this.camera;

    if (this.perilousCd > 0) this.perilousCd--;
    if (this.shake > 0.15) this.shake *= 0.86; else this.shake = 0;
    if (this.flash > 0) this.flash--;
    if (this.msgT > 0) this.msgT--;
    if (this.subT > 0) this.subT--;
    if (P.flash > 0) P.flash--;
    if (P.revFx > 0) P.revFx--;
    if (this.reviveFx > 0) this.reviveFx--;
    if (this.lastScoreT > 0) this.lastScoreT--;
    this.lowHpTint = P.hp < 30 ? Math.min(1, this.lowHpTint + 0.02) : Math.max(0, this.lowHpTint - 0.02);
    this.t++;
    this.S.t++;
    P.animT++;
    P.moving = false;
    if (P.tapCd > 0) P.tapCd--;
    if (P.defLock > 0) P.defLock--;
    if (P.atkCd > 0) P.atkCd--;
    if (P.shockFx > 0) P.shockFx--;

    // ---- mouse aim ----
    const wmx = cam.x + (input.mx - this.w / 2) / cam.z;
    const wmy = cam.y + (input.my - this.h / 2) / (cam.z * cam.ky);
    P.fa = Math.atan2(wmy - P.y, wmx - P.x);

    // ---- input intent ----
    const mxv = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
    const myv = (input.down('KeyS') ? 1 : 0) - (input.down('KeyW') ? 1 : 0);
    const ml = Math.hypot(mxv, myv);
    const ix = ml ? mxv / ml : 0;
    const iy = ml ? myv / ml : 0;

    // ---- player ----
    if (P.stun > 0) {
      P.stun--;
      if (P.stun === 0) this.spawnText(P.x, P.y - 68, 'Recovered', '#d2e1ff', 34);
    } else {
      // dodge-step
      if (input.pressed('Space') && P.dd <= 0) {
        P.dx = ml ? ix : Math.cos(P.fa);
        P.dy = ml ? iy : Math.sin(P.fa);
        P.dd = 14;
        P.iv = 9;
        this.S.dg++;
        audio.dodge();
        for (let i = 0; i < 8; i++) {
          this.particles.push(new Particle(
            P.x, P.y, 'smoke', '#a99d8b', 16 + Math.random() * 10,
            -P.dx * (1 + Math.random() * 2) + (Math.random() - 0.5),
            -P.dy * (1 + Math.random() * 2) + (Math.random() - 0.5),
            0.5, 3 + Math.random() * 3
          ));
        }
      }

      // hop (Shift) — clears amber sweeps
      if ((input.pressed('ShiftLeft') || input.pressed('ShiftRight')) && P.hop <= 0 && P.dd <= 0) {
        P.hop = 22;
        audio.hop();
      }

      // deflect tap (hold to guard)
      if (input.btnPressed(2)) {
        if (P.defLock > 0) {
          this.spawnText(P.x, P.y - 64, 'Guard Jammed', '#b9ad97', 24);
        } else {
          if (P.tapCd <= 0) { P.tapCd = 60; P.tapN = 0; }
          P.tapN++;
          if (P.tapN > 3) {
            P.defLock = 42;
            P.def = 0;
            this.spawnText(P.x, P.y - 64, 'Guard Jammed', '#ff8a70', 36);
          } else {
            P.def = 12;
            audio.clash();
          }
        }
      }
      P.gd = input.btnDown(2) && P.defLock <= 0 ? 1 : 0;

      // Q — Spirit Shockwave (2 emblems)
      if (input.pressed('KeyQ') && P.em >= 2 && P.at <= 0 && P.dd <= 0) {
        P.em -= 2;
        P.shock = true;
        P.at = 20;
        P.atMax = 20;
        P.atkCd = 14;
        P.ab = 0;
        audio.shock();
      }

      // attack buffer + hold-to-repeat
      if (input.btnPressed(0)) P.ab = 10;
      if ((P.ab > 0 || input.btnDown(0)) && P.at <= 0 && P.atkCd <= 0 && P.dd <= 0) {
        P.at = 16;
        P.atMax = 16;
        P.ab = 0;
        audio.swing();
      }

      // movement
      if (P.dd > 0) {
        P.x += P.dx * 5.2;
        P.y += P.dy * 5.2;
        P.dd--;
      } else {
        const sp = 2.7 * (P.gd ? 0.55 : 1) * (P.at > 0 ? 0.45 : 1);
        if (ml) {
          P.x += ix * sp;
          P.y += iy * sp;
          P.moving = true;
          P.ph += 0.3;
        }
      }

      // swing progression
      if (P.at > 0) {
        const total = P.atMax || 16;
        const progress = 1 - P.at / total;
        P.wa = P.fa - 1.25 + progress * 2.5;
        P.at--;
        if (P.at === 8) {
          if (!P.shock) this.S.swings += 1;
          this.playerStrike(P, audio);
          P.atkCd = 7;
        }
        if (P.at === 0 && P.shock) P.shock = false;
      }
    }

    // hop physics
    if (P.hop > 0) {
      P.hop--;
      P.lift = Math.sin(P.hop / 22 * Math.PI) * 40;
      if (P.hop === 0) {
        P.lift = 0;
        audio.hopLand();
        this.spawnSpark(P.x, P.y, 8, '#c9bfa8', 3, 14, 1.2);
      }
    } else {
      P.lift = 0;
    }

    // posture regeneration
    if (P.po > 0) {
      const regen = (P.gd ? 0.10 : 0.22) * (P.hp < 40 ? 0.5 : 1);
      P.po = Math.max(0, P.po - regen);
    }

    // arena bound
    const pr = Math.hypot(P.x, P.y);
    if (pr > ARENA_R) { P.x *= ARENA_R / pr; P.y *= ARENA_R / pr; }

    // ---- enemies ----
    this.enemies.forEach(e => this.updateEnemy(e, P, audio));

    // separation + bounds
    const list = this.enemies.filter(e => !e.dead);
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        let sx = b.x - a.x, sy = b.y - a.y;
        const sd = Math.hypot(sx, sy) || 1;
        const minD = 44 + 12 * ((a.sc - 1) + (b.sc - 1));
        if (sd < minD) {
          const push = (minD - sd) * 0.35;
          sx /= sd; sy /= sd;
          a.x -= sx * push; a.y -= sy * push;
          b.x += sx * push; b.y += sy * push;
        }
      }
      // don't stand inside the player
      let pdx = a.x - P.x, pdy = a.y - P.y;
      const pd = Math.hypot(pdx, pdy) || 1;
      const minP = a.k === 'boss' ? 40 : 30;
      if (pd < minP && a.st !== 's' && a.st !== 'r') {
        a.x += pdx / pd * (minP - pd) * 0.5;
        a.y += pdy / pd * (minP - pd) * 0.5;
      }
      const rad = Math.hypot(a.x, a.y);
      if (rad > ENEMY_R) { a.x *= ENEMY_R / rad; a.y *= ENEMY_R / rad; }
    }

    // fire hazards
    this.updateHazards(P, audio);

    // drop enemies that are fully dead (reviving revenants stay)
    this.enemies = this.enemies.filter(e => !(e.dead && e.reviveT <= 0));

    // effects
    this.updateFxOnly();

    // boss phase transition
    this.checkBossPhase(audio);

    // ---- wave progression ----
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

    // ---- death & Ember Return ----
    if (P.hp <= 0 && this.state === 'PLAYING') {
      if (P.rev > 0) {
        P.rev--;
        P.hp = 50;
        P.po = 0;
        P.stun = 0;
        P.iv = 60;
        P.at = 0;
        P.ab = 0;
        P.dd = 0;
        P.hop = 0;
        P.lift = 0;
        P.def = 0;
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
          if (e.st !== 's') { e.st = 'r'; e.tm = 55; e.at = ''; }
          e.combo = 0;
        });
        this.hazards = [];
      } else {
        P.hp = 0;
        this.state = 'GAMEOVER';
        this.endT = 0;
        this.screenShake(18);
        this.spawnFlash(10);
        audio.death();
      }
    }

    // ---- camera ----
    cam.update(P, this.enemies, input, this.w, this.h);
  }
}
