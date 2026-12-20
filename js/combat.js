/**
 * Hollow Meridian — combat helpers.
 * Pure hit-testing geometry used by both the simulation (world.js) and the
 * renderer (render.js) so telegraph decals always match the real hitboxes.
 */
import { ATK } from './entities.js';

export const DEFLECT_WINDOW = 12;      // frames before impact a tap deflects
export const PERFECT_FRAMES   = 5;     // first frames of the window = perfect

/* Shared hitbox dimensions (world units). */
export const HIT = {
  player: { r: 78, half: 1.15 },
  std:    { r: 94, half: 1.00 },
  swp:    { r: 132, half: 2.35 },      // ~270° sweeping arc
  grab:   { r: 94 },
  thr:    { len: 166, width: 30 }
};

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
  let diff = Math.atan2(dy, dx) - hb.ang;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff) <= hb.half;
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

/* Posture gain clamped to 100; returns true if posture just broke. */
export function addPosture(e, v){
  e.po = Math.min(100, e.po + v);
  return e.po >= 100 && e.st !== 's';
}

/* Attack ids that are perilous ("危") tells. */
export function isPerilous(at){
  return !!(ATK[at] && ATK[at].pe);
}
