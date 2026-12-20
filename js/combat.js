/**
 * Hollow Meridian &mdash; combat helpers.
 * Pure hit-testing & damage math used by the world update step.
 */
import { ATK, PI2 } from './entities.js';

export const DEFLECT_WINDOW = 12;      // frames before impact a tap deflects
export const PERFECT_FRAMES   = 5;     // first frames of the window = perfect

/* Build a player attack hitbox (arc in front of facing). */
export function playerHitbox(p){
  return { kind: 'arc', x: p.x, y: p.y, a: p.fa - 1.05, b: p.fa + 1.05, r: 70 };
}

/* Build an enemy attack hitbox based on its attack type. */
export function enemyHitbox(e){
  if (e.at === 'thr') {
    return { kind: 'line', x: e.x, y: e.y, a: e.lk, len: 150, width: 30 };
  }
  if (e.at === 'swp') {
    return { kind: 'arc', x: e.x, y: e.y, a: e.lk - PI2 / 2, b: e.lk + PI2 / 2, r: 125 };
  }
  if (e.at === 'grab') {
    return { kind: 'circle', x: e.x, y: e.y, r: 85 };
  }
  return { kind: 'arc', x: e.x, y: e.y, a: e.lk - 0.95, b: e.lk + 0.95, r: 90 };
}

/* Point vs arc hitbox. */
export function pointInArc(px, py, hb){
  const dx = px - hb.x;
  const dy = py - hb.y;
  const d = Math.hypot(dx, dy);
  if (d > hb.r) return false;
  let ang = Math.abs(Math.atan2(dy, dx) - hb.a);
  if (ang > Math.PI) ang = PI2 - ang;
  const half = hb.b != null ? Math.abs(hb.b - hb.a) : 0;
  if (hb.b != null) {
    // sweep arc: normalise start angle so the arc covers hb.a..hb.b across PI
    const start = hb.a - half;
    let diff = Math.atan2(dy, dx) - start;
    while (diff < -Math.PI) diff += PI2;
    while (diff > Math.PI) diff -= PI2;
    return Math.abs(diff) <= half + 0.15;
  }
  return ang < 1.05;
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
  return Math.hypot(px - hb.x, py - hb.y) < hb.r;
}

/* Test whether a world point is inside an enemy attack hitbox. */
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
