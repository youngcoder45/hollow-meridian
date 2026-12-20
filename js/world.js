/**
 * Hollow Meridian &mdash; world simulation.
 * Camera, waves, spawning, enemy AI, player input & combat update.
 * Also tracks combat stats (S), floating damage numbers (DN), and pause state.
 */
import { SET } from './settings.js';
import { Player, Enemy, Particle, FloatingText, TYPES, ATK, PAL } from './entities.js';
import { enemyHitbox, hitTest, playerHitbox, pointInArc, addPosture } from './combat.js';

const PI2 = Math.PI * 2;
const WAVE_ENEMIES = [
  ['foot', 'foot'],
  ['foot', 'lance'],
  ['reav', 'lance'],
  ['boss']
];

export class Camera {
  constructor(){
    this.x = 0;
    this.y = 0;
    this.z = 0.9;
    this.ky = 0.72;
    this.state = 'o';
    this.blend = 0;
  }

  update(player, enemies){
    let alive = enemies.filter(e => !e.dead);
    let want = 'o';
    let dm = 1e9;
    let bossNear = false;
    alive.forEach(e => {
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      dm = Math.min(dm, d);
      if (e.k === 'boss' && d < 400) bossNear = true;
    });
    if (bossNear || (alive.length === 1 && dm < 320)) want = 'd';
    else if (alive.length >= 1 && dm < 400) want = 's';

    if (want !== this.state) {
      this.blend++;
      const need = want === 'd' ? 24 : 75;
      if (this.blend >= need) this.state = want;
    } else {
      this.blend = 0;
    }

    const tz = SET.zoom * { o: 0.95, s: 1.12, d: 1.6 }[this.state];
    const tk = { o: 0.72, s: 0.66, d: 0.54 }[this.state];
    this.z += (tz - this.z) * 0.05;
    this.ky += (tk - this.ky) * 0.05;

    let bx = 0, by = 0;
    if (this.state === 'd' && alive.length > 0) {
      const near = alive.reduce((a, b) => {
        const da = Math.hypot(a.x - player.x, a.y - player.y);
        const db = Math.hypot(b.x - player.x, b.y - player.y);
        return da < db ? a : b;
      });
      bx = (near.x - player.x) * 0.24;
      by = (near.y - player.y) * 0.24;
    }
    this.x += (player.x + bx - this.x) * 0.09;
    this.y += (player.y + by - this.y) * 0.09;

    const r = 560;
    this.x = Math.max(-r, Math.min(r, this.x));
    this.y = Math.max(-r, Math.min(r, this.y));
  }
}

export class World {
  constructor(w, h){
    this.w = w;
    this.h = h;
    this.player = new Player();
    this.enemies = [];
    this.particles = [];
    this.texts = [];
    this.damageNumbers = [];
    this.camera = new Camera();
    this.state = 'PLAYING';
    this.wave = 0;
    this.waveTimer = 0;
    this.kills = 0;
    this.perilousCd = 0;
    this.shake = 0;
    this.flash = 0;
    this.msg = '';
    this.msgT = 0;
    this.lowHpTint = 0;
    this.paused = false;
    this.t = 0; // frame counter for stats/tips

    this.S = {
      t: 0, df: 0, pf: 0, db: 0, hits: 0,
      swings: 0, taken: 0, dg: 0, cn: 0
    };

    // atmospheric falling leaves
    this.leaves = [];
    for (let li = 0; li < 46; li++){
      this.leaves.push({
        x: Math.random() * 2000,
        y: Math.random() * 1200,
        vy: 0.6 + Math.random() * 1.2,
        vx: -0.4 - Math.random() * 0.8,
        r: Math.random() * 6,
        rv: (Math.random() - 0.5) * 0.1,
        s: 3 + Math.random() * 3,
        c: ['#b5321f', '#d9632a', '#e39a35'][li % 3]
      });
    }
  }

  reset(){
    this.player = new Player();
    this.enemies = [];
    this.particles = [];
    this.texts = [];
    this.damageNumbers = [];
    this.camera = new Camera();
    this.state = 'PLAYING';
    this.wave = 1;
    this.waveTimer = 0;
    this.kills = 0;
    this.perilousCd = 0;
    this.shake = 0;
    this.flash = 0;
    this.msg = '';
    this.msgT = 0;
    this.lowHpTint = 0;
    this.paused = false;
    this.dying = false;
    this.dT = 0;
    this.t = 0;
    this.S = {
      t: 0, df: 0, pf: 0, db: 0, hits: 0,
      swings: 0, taken: 0, dg: 0, cn: 0
    };
    this.leaves = [];
    for (let li = 0; li < 46; li++){
      this.leaves.push({
        x: Math.random() * 2000,
        y: Math.random() * 1200,
        vy: 0.6 + Math.random() * 1.2,
        vx: -0.4 - Math.random() * 0.8,
        r: Math.random() * 6,
        rv: (Math.random() - 0.5) * 0.1,
        s: 3 + Math.random() * 3,
        c: ['#b5321f', '#d9632a', '#e39a35'][li % 3]
      });
    }
    this.spawn(0);
  }

  spawn(index){
    const defs = WAVE_ENEMIES[index];
    this.enemies = defs.map((kind, i) => {
      const a = (i / defs.length) * PI2 + 0.7;
      return new Enemy(kind, Math.cos(a) * 300, Math.sin(a) * 300 * 0.75);
    });
    this.msg = index === 3 ? 'Matsuri, the Lantern Duelist' : `Wave ${index + 1} of 4`;
    this.msgT = 170;
    if (index === 3) {
      this.camera.state = 'd';
    }
  }

  nextWave(audio){
    this.wave++;
    if (this.wave > 4){
      this.state = 'VICTORY';
      return;
    }
    this.player.hp = Math.min(100, this.player.hp + 30);
    this.player.po = Math.max(0, this.player.po - 25);
    this.spawn(this.wave - 1);
    audio.waveStart();
  }

  /* ------------------------------------------------------------------ */
  /* Damage numbers                                                     */
  /* ------------------------------------------------------------------ */
  dn(x, y, v, isHit){
    this.damageNumbers.push({
      x, y, v,
      life: 0, maxLife: 40,
      h: isHit ? 1 : 0,
      offset: 0
    });
  }

  spawnSpark(x, y, n, color, speed, life){
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI2;
      const v = speed * (0.4 + Math.random());
      this.particles.push(new Particle(x, y, 'spark', color, 12 + Math.random() * 10,
        Math.cos(a) * v, Math.sin(a) * v, 1 + Math.random() * 3, 1.4));
    }
  }

  spawnBlood(x, y, n){
    for (let i = 0; i < n; i++) {
      const a = Math.random() * PI2;
      const v = 1 + Math.random() * 3.5;
      this.particles.push(new Particle(x, y, 'blood', '#a8231b', 20 + Math.random() * 14,
        Math.cos(a) * v, Math.sin(a) * v, 1 + Math.random() * 3.5, 1.6));
    }
  }

  spawnText(x, y, text, color, life){
    this.texts.push(new FloatingText(x, y, text, color, life));
  }

  screenShake(n){ this.shake = Math.max(this.shake, n); }
  spawnFlash(n){ this.flash = Math.max(this.flash, n); }

  killEnemy(e){
    const idx = this.enemies.indexOf(e);
    if (idx >= 0) this.enemies.splice(idx, 1);
    this.kills++;
    const P = this.player;
    P.em = Math.min(6, P.em + 1);
    if (this.kills % 2 === 0 && P.rev < 3){
      P.rev++;
      this.spawnText(P.x, P.y - 60, 'Ember Restored', '#d4a24a', 70);
    }
  }

  damagePlayer(n, po, heavy){
    const P = this.player;
    const m = (P.stun > 0 ? 2 : 1) * SET.diff;
    const dealt = Math.floor(n * m);
    P.hp -= dealt;
    this.S.taken += dealt;
    this.dn(P.x, P.y, dealt, 1);
    P.po += po;
    P.flash = 6;
    this.screenShake(8);
    this.spawnBlood(P.x, P.y, 12);
    if (P.po >= 100 && P.stun <= 0){
      P.stun = 95;
      P.po = 0;
      this.spawnText(P.x, P.y - 70, 'Posture Broken', '#ff6e52', 90);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Player attack lands (frame 8 of windup)                            */
  /* ------------------------------------------------------------------ */
  playerStrike(P){
    const hb = playerHitbox(P);
    let hitAny = false;
    const shock = P.shock;
    P.shock = false;

    this.enemies.slice().forEach(e => {
      if (e.dead || e.st === 'd') return;
      if (!pointInArc(e.x, e.y, hb)) return;
      hitAny = true;

      if (e.st === 's'){
        e.pips--;
        this.screenShake(12);
        this.spawnFlash(12);
        this.spawnBlood(e.x, e.y, 44);
        this.spawnSpark(e.x, e.y, 14, '#ffffff', 8);
        P.em = Math.min(6, P.em + 1);
        this.spawnText(e.x, e.y - 70, 'Deathblow', '#d4a24a', 70);
        if (e.pips <= 0){
          e.dead = true;
          this.killEnemy(e);
        } else {
          e.po = 0;
          e.st = 'r';
          e.tm = 50;
          this.spawnText(e.x, e.y - 70, 'Pip Broken', '#e8d9a0', 70);
        }
        return;
      }

      if (shock){
        const dd = Math.hypot(e.x - P.x, e.y - P.y) || 1;
        e.x += (e.x - P.x) / dd * 55;
        e.y += (e.y - P.y) / dd * 55;
        addPosture(e, 22);
        this.spawnSpark(e.x, e.y, 8, '#ffeaa7', 5);
        return;
      }

      e.hp -= 8;
      this.S.hits += 1;
      this.dn(e.x, e.y, 8, 0);
      addPosture(e, e.k === 'boss' ? 9 : 12);
      this.spawnSpark(e.x, e.y, 6, '#ffeaa7', 5);
      this.spawnBlood(e.x, e.y, 4);
      if (e.hp <= 0){
        if (e.k === 'boss'){
          e.hp = 1;
          addPosture(e, 100);
        } else {
          e.dead = true;
          this.killEnemy(e);
        }
      }
    });

    if (shock){
      this.spawnSpark(P.x, P.y, 26, '#e2a63c', 7);
      this.screenShake(10);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Enemy attack lands                                                 */
  /* ------------------------------------------------------------------ */
  enemyStrike(e, P, audio){
    const hb = enemyHitbox(e);
    const hit = hitTest(P.x, P.y, hb);
    e.st = 'r';
    e.tm = 28;
    e.wa = e.lk;
    if (!hit) return;

    const a = ATK[e.at];

    if (P.iv > 0){
      if (e.at === 'thr'){
        const tx = e.x - P.x, ty = e.y - P.y;
        const tl = Math.hypot(tx, ty) || 1;
        if ((P.dx * tx + P.dy * ty) / tl > 0.35){
          addPosture(e, 45);
          this.spawnSpark(e.x, e.y, 16, '#ff8a66', 6);
          this.spawnText(P.x, P.y - 60, 'Pierce Counter', '#fff2b0', 50);
          P.em = Math.min(6, P.em + 1);
          this.screenShake(7);
          return;
        }
      }
      return;
    }

    if (P.hop > 0 && e.at === 'swp'){
      addPosture(e, 25);
      this.spawnText(P.x, P.y - 60, 'Hop', '#d4a24a', 40);
      this.spawnSpark(P.x, P.y - 30, 10, '#fff', 4);
      return;
    }

    if (e.at === 'grab'){
      if (P.gd){
        this.damagePlayer(a.dmg * 0.35, a.po * 0.4, true);
      } else {
        this.damagePlayer(a.dmg, a.po, true);
      }
      return;
    }

    if (P.def > 0){
      const pf = P.def > 7;
      this.S.df += 1;
      if (pf) this.S.pf += 1;
      addPosture(e, pf ? 32 : 18);
      if (pf){
        P.em = Math.min(6, P.em + 1);
        this.spawnText(P.x, P.y - 60, 'Perfect Deflect', '#fff2b0', 45);
        this.screenShake(7);
        this.spawnSpark((P.x + e.x) / 2, (P.y + e.y) / 2, 26, '#ffeaa7', 8);
      } else {
        this.screenShake(4);
        this.spawnSpark((P.x + e.x) / 2, (P.y + e.y) / 2, 14, '#d2e1ff', 6);
      }
      return;
    }

    if (P.gd){
      this.damagePlayer(a.dmg * 0.35, a.po * 0.5, true);
      this.spawnSpark(P.x, P.y, 8, '#d2e1ff', 4);
      return;
    }

    this.damagePlayer(a.dmg, a.po * 0.5, true);
  }

  /* ------------------------------------------------------------------ */
  /* Enemy AI                                                           */
  /* ------------------------------------------------------------------ */
  updateEnemy(e, P, audio){
    if (e.dead) return;
    const dx = P.x - e.x, dy = P.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    const a = ATK[e.at] || { du: 30 };
    e.ph += 0.22;

    if (e.st === 's'){
      e.tm--;
      e.wa = e.lk;
      if (e.tm <= 0){
        e.st = 'i';
        e.po = 0;
        e.cd = 40;
      }
      return;
    }
    if (e.st === 'r'){
      e.tm--;
      e.wa = e.lk;
      if (e.tm <= 0){
        e.st = 'i';
        e.cd = 30 + Math.random() * 40;
      }
      return;
    }
    if (e.st === 't'){
      e.tm++;
      const pct = e.tm / e.du;
      if (e.at !== 'swp' && e.tm < e.du * 0.62) e.lk = Math.atan2(dy, dx);
      e.wa = e.lk + (1 - pct) * 2.0 * (e.at === 'swp' ? 1 : -1);
      if (e.tm >= e.du) this.enemyStrike(e, P, audio);
      return;
    }

    e.fa = Math.atan2(dy, dx);
    e.wa = e.lk;
    if (d > e.rg){
      e.x += dx / d * e.s;
      e.y += dy / d * e.s;
    }
    e.cd--;
    const busy = this.enemies.filter(x => x.st === 't' || x.st === 'r').length;
    if (e.cd <= 0 && d < e.rg + 36 && busy < 2 && this.perilousCd <= 0){
      let at = 'std';
      const q = Math.random();
      let perilous = false;
      if (e.k === 'lance' && q < 0.55){ at = 'thr'; perilous = true; }
      else if (e.k === 'reav' && q < 0.52){ at = 'swp'; perilous = true; }
      else if (e.k === 'boss'){
        if (q < 0.30){ at = 'thr'; perilous = true; }
        else if (q < 0.58){ at = 'swp'; perilous = true; }
        else if (q < 0.80){ at = 'grab'; perilous = true; }
      }
      if (perilous){
        this.perilousCd = 150;
      }
      e.st = 't';
      e.at = at;
      e.tm = 0;
      e.du = ATK[at].du;
      e.lk = Math.atan2(dy, dx);
      e.cd = 45 + Math.random() * 45;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Main update                                                        */
  /* ------------------------------------------------------------------ */
  update(input, audio){
    if (this.paused) return;
    const P = this.player;
    const cam = this.camera;

    if (this.perilousCd > 0) this.perilousCd--;
    if (this.shake > 0) this.shake *= 0.88;
    if (this.flash > 0) this.flash--;
    if (this.msgT > 0) this.msgT--;
    if (P.flash > 0) P.flash--;
    this.lowHpTint = P.hp < 30 ? Math.min(1, this.lowHpTint + 0.02) : Math.max(0, this.lowHpTint - 0.02);
    this.t++;
    this.S.t++;

    // ---- mouse aim ----
    const wmx = cam.x + (input.mx - this.w / 2) / cam.z;
    const wmy = cam.y + (input.my - this.h / 2) / (cam.z * cam.ky);
    P.fa = Math.atan2(wmy - P.y, wmx - P.x);

    // ---- input intent ----
    let mxv = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
    let myv = (input.down('KeyS') ? 1 : 0) - (input.down('KeyW') ? 1 : 0);
    const ml = Math.hypot(mxv, myv);
    if (ml) { mxv /= ml; myv /= ml; }

    // ---- player ----
    if (P.stun > 0){
      P.stun--;
    } else {
      if (input.pressed('Space') && P.dd <= 0){
        P.dx = ml ? mxv : Math.cos(P.fa);
        P.dy = ml ? myv : Math.sin(P.fa);
        P.dd = 14;
        P.iv = 8;
        this.S.dg += 1;
        audio.dodge();
      }
      if ((input.pressed('ShiftLeft') || input.pressed('ShiftRight')) && P.hop <= 0 && P.dd <= 0){
        P.hop = 22;
        audio.hop();
      }
      if (input.btnPressed(0)) P.ab = 10;
      if (input.btnPressed(2)){ P.def = 12; audio.clash(); }
      P.gd = input.btnDown(2) ? 1 : 0;
      if (input.pressed('KeyQ') && P.em >= 2 && P.at <= 0 && P.dd <= 0 && P.stun <= 0){
        P.em -= 2;
        P.shock = true;
        P.at = 20;
        P.ab = 0;
        audio.swing();
      }
      if (P.ab > 0 && P.at <= 0 && P.dd <= 0 && P.stun <= 0){
        P.at = 16;
        P.ab = 0;
        audio.swing();
      }
      if (P.dd > 0){
        P.x += P.dx * 5;
        P.y += P.dy * 5;
        P.dd--;
      } else if (P.stun <= 0){
        const sp = 2.4 * (P.gd ? 0.55 : 1) * (P.at > 0 ? 0.45 : 1);
        P.x += mxv * sp;
        P.y += myv * sp;
        if (ml) P.ph += 0.3;
      }
      if (P.at > 0){
        P.wa = P.fa - 1.2 + (16 - P.at) / 16 * 2.4;
        P.at--;
        if (P.at === 8) {
          this.S.swings += 1;
          this.playerStrike(P);
        }
      }
    }
    if (P.ab > 0) P.ab--;
    if (P.def > 0) P.def--;
    if (P.iv > 0) P.iv--;
    if (P.hop > 0){
      P.hop--;
      P.lift = Math.sin(P.hop / 22 * Math.PI) * 38;
      if (P.hop === 0) P.lift = 0;
    } else {
      P.lift = 0;
    }

    if (P.po > 0){
      const regen = (P.gd ? 0.10 : 0.22) * (P.hp < 40 ? 0.5 : 1);
      P.po = Math.max(0, P.po - regen);
    }

    const pr = Math.hypot(P.x, P.y);
    if (pr > 520){ P.x *= 520 / pr; P.y *= 520 / pr; }

    // ---- enemies ----
    this.enemies.forEach(e => this.updateEnemy(e, P, audio));

    // ---- particles / text / damage numbers ----
    this.particles = this.particles.filter(p => p.update());
    this.texts = this.texts.filter(t => t.update());
    this.damageNumbers = this.damageNumbers.filter(d => {
      d.life++;
      d.offset -= 0.6;
      return d.life < 40;
    });

    // atmospheric leaves
    this.leaves.forEach(l => {
      l.y += l.vy;
      l.x += l.vx + Math.sin(l.y * 0.02) * 0.6;
      l.r += l.rv;
      if (l.y > this.h + 10 || l.x < -10){
        l.y = -10;
        l.x = Math.random() * (this.w + 300);
      }
    });

    // ---- wave progression ----
    const alive = this.enemies.filter(e => !e.dead);
    if (alive.length === 0){
      if (this.waveTimer === 0) this.waveTimer = 110;
      this.waveTimer--;
      if (this.waveTimer <= 0) this.nextWave(audio);
    } else {
      this.waveTimer = 0;
    }

    // ---- death / resurrection ----
    if (P.hp <= 0 && !this.dying){
      this.dying = true;
      if (P.rev > 0){
        P.rev--;
        P.hp = 50;
        P.po = 0;
        P.stun = 0;
        P.iv = 45;
        audio.revive();
        this.spawnText(P.x, P.y - 70, 'Ember Return', '#d4a24a', 90);
        alive.forEach(e => {
          const dd = Math.hypot(e.x - P.x, e.y - P.y) || 1;
          e.x += (e.x - P.x) / dd * 150;
          e.y += (e.y - P.y) / dd * 150;
          if (e.st !== 's'){ e.st = 'r'; e.tm = 60; }
        });
        this.dying = false;
      } else {
        this.state = 'GAMEOVER';
        audio.postureBreak();
      }
    }

    // camera
    cam.update(P, this.enemies);
  }
}
