/**
 * Hollow Meridian — entities & combat constants.
 * Plain data objects + tiny update helpers, shared by the simulation
 * (world.js), renderer (render.js) and asset loader (assets.js).
 */
export const PI2 = Math.PI * 2;

/* Attack definitions: duration (frames), damage, posture damage, perilous flag */
export const ATK = {
  std:  { du: 34, dmg: 12, po: 15, pe: 0 },   // standard strike  → deflect or sidestep
  thr:  { du: 54, dmg: 26, po: 30, pe: 1 },   // perilous thrust  → dodge toward (Pierce Counter)
  swp:  { du: 56, dmg: 26, po: 30, pe: 1 },   // perilous sweep   → hop over
  grab: { du: 66, dmg: 38, po: 42, pe: 2 }    // perilous grab    → dodge out, cannot block
};

export const COL = {
  std:  '255,236,214',
  thr:  '255,74,62',
  swp:  '255,178,48',
  grab: '190,104,232'
};

/* Enemy archetypes.  `tint` selects the recoloured sprite sheet. */
export const TYPES = {
  foot:     { key: 'foot',     name: 'Ashen Footman',        hp: 42,  rg: 112, s: 1.25, sc: 1.00, tint: 'steel',   weight: 1, palette: 'foot' },
  lance:    { key: 'lance',    name: 'Hook-Spear Lancer',    hp: 50,  rg: 166, s: 1.45, sc: 1.00, tint: 'crimson', weight: 1, palette: 'lance' },
  reav:     { key: 'reav',     name: 'Hollow Reaver',        hp: 96,  rg: 106, s: 0.82, sc: 1.42, tint: 'ember',   weight: 2, palette: 'reav' },
  revenant: { key: 'revenant', name: 'Lantern Revenant',     hp: 58,  rg: 122, s: 1.18, sc: 1.04, tint: 'ghost',   weight: 2, palette: 'revenant' },
  boss:     { key: 'boss',     name: 'Matsuri, the Lantern Duelist', hp: 180, rg: 116, s: 1.34, sc: 1.20, tint: 'gold', weight: 3, palette: 'boss' }
};

/* Per-type palette for the procedural fallback figures. */
export const PAL = {
  player:   { body: '#d6d1c6', sash: '#d4a24a', head: '#ece8df', weapon: '#cfe4ff', coat: '#b5552a', legs: '#2a2b3a' },
  foot:     { body: '#8b97a8', sash: '#6d7684', head: '#b9c2ce', weapon: '#d7dee8', coat: '#3d4654', legs: '#232a34' },
  lance:    { body: '#b0483c', sash: '#7a1f18', head: '#d06a58', weapon: '#d9c0a8', coat: '#4a1c1a', legs: '#261416' },
  reav:     { body: '#c77a3a', sash: '#6e2a14', head: '#e0a060', weapon: '#ffd9a0', coat: '#4a2414', legs: '#2a1610' },
  revenant: { body: '#7fd8cc', sash: '#2f6f70', head: '#c8f4ee', weapon: '#b9f5ee', coat: '#234a4d', legs: '#16302f' },
  boss:     { body: '#d9b24a', sash: '#a82a20', head: '#f0d070', weapon: '#cfe4ff', coat: '#26304a', legs: '#1c2338' }
};

/* ------------------------------------------------------------------ */
/* Player                                                              */
/* ------------------------------------------------------------------ */
export class Player {
  constructor(){
    this.reset();
  }

  reset(){
    this.x = 0;
    this.y = 70;
    this.fa = -Math.PI / 2;      // facing angle (aimed at mouse)
    this.wa = 0;                 // weapon angle (fallback renderer)
    this.hp = 100;
    this.maxHp = 100;
    this.po = 0;                 // posture 0–100
    this.em = 0;                 // spirit emblems 0–6
    this.rev = 1;                // Ember Return charges 0–3
    this.stun = 0;               // posture break frames
    this.at = 0;                 // attack windup frames remaining
    this.atMax = 16;             // duration of current swing (for animation)
    this.atkCd = 0;              // frames between auto-chained swings
    this.ab = 0;                 // buffered attack frames
    this.dd = 0;                 // dodge frames remaining
    this.dx = 0; this.dy = 0;    // dodge velocity
    this.iv = 0;                 // invulnerability frames
    this.hop = 0;                // hop (airborne) frames
    this.lift = 0;               // visual hop height (world units)
    this.def = 0;                // deflect-ready frames (tap)
    this.gd = 0;                 // guard held
    this.flash = 0;              // hit flash frames
    this.shock = false;          // Q shockwave queued for next strike frame
    this.shockFx = 0;            // shockwave visual ring frames
    this.tapN = 0;               // deflect taps inside current window
    this.tapCd = 0;              // spam window frames remaining
    this.defLock = 0;            // guard-jam frames remaining
    this.ph = 0;                 // legacy bob phase
    this.animT = 0;              // animation clock
    this.moving = false;
    this.revFx = 0;              // ember-return visual
  }
}

/* ------------------------------------------------------------------ */
/* Enemy                                                               */
/* ------------------------------------------------------------------ */
export class Enemy {
  constructor(kind, x, y){
    const t = TYPES[kind];
    this.k = kind;
    this.name = t.name;
    this.x = x;
    this.y = y;
    this.sx = x;
    this.sy = y;
    this.hp = t.hp;
    this.mhp = t.hp;
    this.po = 0;
    this.rg = t.rg;
    this.s = t.s;
    this.sc = t.sc;
    this.fa = Math.PI;           // facing
    this.lk = Math.PI;           // aim / attack line
    this.wa = Math.PI;           // weapon angle (fallback renderer)
    this.st = 'i';               // i idle | a approach | t telegraph | r recover | s staggered | d dead
    this.tm = 0;                 // timer inside state
    this.du = 0;                 // telegraph duration
    this.at = '';                // current attack id
    this.cd = 55 + Math.random() * 50;
    this.ph = Math.random() * 100;
    this.animT = Math.random() * 100;
    this.pips = kind === 'boss' ? 2 : 1;
    this.dead = false;
    this.counted = false;
    this.deathT = 0;
    this.flash = 0;
    this.jx = 0;
    this.moving = false;
    this.combo = 0;              // follow-up standard attacks queued
    this.strafe = Math.random() < 0.5 ? 1 : -1;
    this.strafeT = 60 + Math.random() * 90;
    this.phase = 1;              // boss phase (1 | 2)
    this.revived = false;        // Lantern Revenant has used its resurrection
    this.reviveT = 0;            // frames left until it rises again
    this.burnT = 0;
  }
}

/* ------------------------------------------------------------------ */
/* Particles                                                          */
/* ------------------------------------------------------------------ */
export class Particle {
  constructor(x, y, kind, color, life, vx, vy, vz, size){
    this.x = x;
    this.y = y;
    this.z = 26;
    this.kind = kind;   // spark | blood | ember | smoke | ring
    this.color = color;
    this.life = 0;
    this.maxLife = life;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz != null ? vz : 1.5;
    this.size = size != null ? size : (1 + Math.random() * 2);
    this.rot = Math.random() * PI2;
    this.rotSp = (Math.random() - 0.5) * 0.2;
  }
  update(){
    this.life++;
    this.x += this.vx;
    this.y += this.vy;
    this.rot += this.rotSp;
    this.z += this.vz;
    this.vz -= this.kind === 'ember' || this.kind === 'smoke' ? 0.05 : 0.24;
    this.vx *= 0.96;
    this.vy *= 0.96;
    if (this.z < 0) {
      this.z = 0;
      this.vz *= -0.28;
      this.vx *= 0.55;
      this.vy *= 0.55;
    }
    return this.life < this.maxLife;
  }
}

/* ------------------------------------------------------------------ */
/* Floating combat text                                               */
/* ------------------------------------------------------------------ */
export class FloatingText {
  constructor(x, y, text, color, life){
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0;
    this.maxLife = life;
  }
  update(){
    this.life++;
    this.y -= 0.55;
    return this.life < this.maxLife;
  }
}
