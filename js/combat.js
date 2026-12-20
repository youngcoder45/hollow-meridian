/**
 * Hollow Meridian — combat helpers.
 * Pure hit-testing geometry and combat timing constants shared by the
 * simulation (world.js) and renderer (render.js) so telegraph decals always
 * match real hitboxes.
 */
import { ATK } from './entities.js';

export const DEFLECT_WINDOW = 12;      // frames before impact a tap deflects
export const PERFECT_FRAMES = 5;       // first frames of the window = perfect
export const DEFLECT_SPAM_MAX = 3;     // max rapid taps per window before jam
export const DEFLECT_SPAM_WINDOW = 60; // frames for spam tracking
export const DEFLECT_JAM_FRAMES = 42;  // brief guard-jam penalty on spam
export const SWING_TOTAL_FRAMES = 16;  // standard player swing duration
export const SWING_ACTIVE_FRAME = 8;   // frame where blade hitbox connects
export const SHOCK_TOTAL_FRAMES = 20;  // shockwave startup/recovery duration
export const SHOCK_RADIUS = 210;       // shockwave world radius
export const SHOCK_COST = 2;           // spirit emblems required
export const THRUST_COUNTER_DOT = 0.35;// min dot product dodging toward enemy

/* Shared hitbox dimensions (world units). */
export const HIT = {
  player: { r: 80, half: 1.15 },
  std:    { r: 94, half: 1.00 },
  swp:    { r: 132, half: 2.35 },      // ~270° sweeping arc
  grab:   { r: 94 },
  thr:    { len: 168, width: 30 }
};

export function angleDiff(a, b){
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function isPerfectDeflect(defFrames){
  return defFrames > (DEFLECT_WINDOW - PERFECT_FRAMES);
}

/* Player strike arc, pointing along the mouse-aimed facing. */
export function playerHitbox(p){
  return { kind: 'arc', x: p.x, y: p.y, ang: p.fa, half: HIT.player.half, r: HIT.player.r };
}

/* Enemy attack hitbox based on its current attack id. */
export function enemyHitbox(e){
  if (e.at === 'thr') {
    return { kind: 'line', x: e.x, y: e.y, a: e.lk, len: HIT.thr.len, width: HIT.thr.width };
  }
  if (e.at === 'swp') {
    return { kind: 'arc', x: e.x, y: e.y, ang: e.lk, half: HIT.swp.half, r: HIT.swp.r };
  }
  if (e.at === 'grab') {
    return { kind: 'circle', x: e.x, y: e.y, r: HIT.grab.r };
  }
  return { kind: 'arc', x: e.x, y: e.y, ang: e.lk, half: HIT.std.half, r: HIT.std.r };
}

/* Point vs facing arc. */
export function pointInArc(px, py, hb){
  const dx = px - hb.x;
  const dy = py - hb.y;
  if (dx * dx + dy * dy > hb.r * hb.r) return false;
  return Math.abs(angleDiff(Math.atan2(dy, dx), hb.ang)) <= hb.half;
}

/* Point vs line (thrust corridor) hitbox. */
export function pointInLine(px, py, hb){
  const dx = px - hb.x;
  const dy = py - hb.y;
  const along = dx * Math.cos(hb.a) + dy * Math.sin(hb.a);
  const perp = Math.abs(-dx * Math.sin(hb.a) + dy * Math.cos(hb.a));
  return along >= 0 && along <= hb.len && perp < hb.width;
}

/* Point vs circle hitbox. */
export function pointInCircle(px, py, hb){
  const dx = px - hb.x;
  const dy = py - hb.y;
  return dx * dx + dy * dy < hb.r * hb.r;
}

/* Test whether a world point is inside any hitbox shape. */
export function hitTest(px, py, hb){
  if (hb.kind === 'arc') return pointInArc(px, py, hb);
  if (hb.kind === 'line') return pointInLine(px, py, hb);
  if (hb.kind === 'circle') return pointInCircle(px, py, hb);
  return false;
}

/* Posture gain scaled by archetype resistance and clamped to 100. */
export function addPosture(e, v){
  const mult = typeof e.poResist === 'number' ? e.poResist : 1;
  e.po = Math.min(100, e.po + v * mult);
  if (typeof e.poRegenDelay === 'number') e.poRegenDelay = 75;
  return e.po >= 100 && e.st !== 's';
}

/* Attack ids that are perilous ("危") tells. */
export function isPerilous(at){
  return !!(ATK[at] && ATK[at].pe);
}

/* Non-hue-only shape symbol & short action cue for each attack type. */
export function attackCue(at){
  if (at === 'thr') return { sym: '▲', kanji: '危', verb: 'THRUST — DODGE IN' };
  if (at === 'swp') return { sym: '⌒', kanji: '危', verb: 'SWEEP — HOP' };
  if (at === 'grab') return { sym: '⬡', kanji: '危', verb: 'GRAB — EVADE' };
  return { sym: '◇', kanji: '', verb: 'DEFLECT' };
}
