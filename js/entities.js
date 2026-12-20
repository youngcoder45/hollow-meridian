/**
 * Hollow Meridian &mdash; entities &amp; combat constants.
 */
export const PI2 = Math.PI * 2;

/* Attack definitions: duration (frames), damage, posture damage, perilous flag */
export const ATK = {
  std:  { du: 30, dmg: 12, po: 15, pe: 0 },
  thr:  { du: 54, dmg: 28, po: 30, pe: 1 },  // perilous thrust &rarr; dodge toward
  swp:  { du: 54, dmg: 28, po: 30, pe: 1 },  // perilous sweep &rarr; hop
  grab: { du: 66, dmg: 45, po: 45, pe: 2 }   // perilous grab &rarr; dodge out
};

export const COL = {
  std:  '255,230,210',
  thr:  '220,70,60',
  swp:  '255,170,50',
  grab: '190,90,220'
};

/* Enemy archetypes */
export const TYPES = {
  foot:  { hp: 42,  rg: 115, s: 1.35, sc: 1.00, color: '#8b7a50',  weight: 1 },
  lance: { hp: 52,  rg: 165, s: 1.55, sc: 1.00, color: '#a52a22',  weight: 1 },
  reav:  { hp: 95,  rg: 105, s: 0.85, sc: 1.50, color: '#7b3b2c',  weight: 2 },
  boss:  { hp: 160, rg: 120, s: 1.45, sc: 1.30, color: '#d6d1c6', weight: 3 }
};

/* Per-type palette for drawn figures */
export const PAL = {
  player: { body: '#d6d1c6', sash: '#d4a24a', head: '#ece8df', weapon: '#cfe4ff' },
  foot:   { body: '#5b4a32', sash: '#8b7a50', head: '#4a3a30',  weapon: '#b8965a' },
  lance:  { body: '#2a1a1c', sash: '#a52a22', head: '#17171c',  weapon: '#c9a88a' },
  reav:   { body: '#7b3b2c', sash: '#4a2a20', head: '#4a2a20',  weapon: '#9a4c3a' },
  boss:   { body: '#ece8df', sash: '#a82a20', head: '#d6d1c6',  weapon: '#cfe4ff' }
};

/* ------------------------------------------------------------------ */
/* Player                                                             */
/* ------------------------------------------------------------------ */
export class Player {
  constructor(){
    this.reset();
  }

  reset(){
    this.x = 0;
    this.y = 60;
    this.fa = 0;                 // facing angle (aimed at mouse)
    this.wa = 0;                 // weapon angle
    this.hp = 100;
    this.maxHp = 100;
    this.po = 0;                 // posture 0&ndash;100
    this.em = 0;                 // spirit emblems 0&ndash;6
    this.rev = 1;                // Ember Return charges
    this.stun = 0;               // posture break frames
    this.at = 0;                 // attack windup frames remaining
    this.ab = 0;                 // buffered attack frames
    this.dd = 0;                 // dodge frames remaining
    this.iv = 0;                 // invulnerability frames
    this.hop = 0;                // hop (airborne) frames
    this.def = 0;                // deflect-ready frames (tap)
    this.gd = 0;                 // guard hold frames
    this.dx = 0; this.dy = 0;    // dodge velocity
    this.ph = 0;                 // walk/idle phase
    this.flash = 0;              // hit flash frames
    this.lift = 0;               // hop height
    this.shock = false;          // Q shockwave pending
    this.wa = 0;                 // weapon angle
  }
}

/* ------------------------------------------------------------------ */
/* Enemy                                                              */
/* ------------------------------------------------------------------ */
export class Enemy {
  constructor(kind, x, y){
    const t = TYPES[kind];
    this.k = kind;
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
    this.wa = Math.PI;           // weapon angle
    this.st = 'i';               // i idle | a approach | t telegraph | r recover | s staggered | d dead
    this.tm = 0;                 // timer inside state
    this.du = 0;                 // telegraph duration
    this.at = '';                // current attack id
    this.cd = 60 + Math.random() * 40;
    this.ph = Math.random() * 100;
    this.pips = kind === 'boss' ? 2 : 1;
    this.dead = false;
    this.flash = 0;
    this.jx = 0;
  }
}

/* ------------------------------------------------------------------ */
/* Particles                                                          */
/* ------------------------------------------------------------------ */
export class Particle {
  constructor(x, y, kind, color, life, vx, vy, vz, size){
    this.x = x;
    this.y = y;
    this.z = 18;
    this.kind = kind;   // spark | blood | leaf | ember
    this.color = color;
    this.life = 0;
    this.maxLife = life;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz || 1.5;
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
    this.vz -= 0.24;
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
