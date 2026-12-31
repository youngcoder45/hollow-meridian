/**
 * Hollow Meridian — renderer.
 * Draws the painted autumn arena, depth-sorted props (trees, stone lanterns,
 * war banners, torii), non-hue-only ground hit-zone decals matching combat.js,
 * player-foot impact timing ring, off-screen threat chevrons, animated WebP
 * sprite sheets (with tinted archetypes & death fades), tapered sword trails,
 * particles, damage numbers, atmospheric mist & leaves, wave banner, and minimap.
 */
import { PI2, COL, PAL, TYPES } from './entities.js';
import { HIT, isPerilous, attackCue, enemyHitbox, hitTest } from './combat.js';
import { SPRITE_SHEETS } from './sprite-manifest.js';
import { SET } from './settings.js';

function drawPolygon(g, sides, r, rot = 0){
  g.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * PI2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

const ENEMY_SPRITES = {
  foot: ['footman', 112, 8],
  lance: ['lancer', 114, 8],
  reav: ['reaver_heavy', 118, 8],
  boss: ['boss_matsuri', 120, 9]
};

export class Renderer {
  constructor(canvas, assets){
    this.g = canvas.getContext('2d');
    this.assets = assets;
    this.w = canvas.width;
    this.h = canvas.height;
    this.dpr = 1;
    this.time = 0;
  }

  resize(w, h, dpr = 1){
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const canvas = this.g.canvas;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  toScreen(x, y, cam){
    return [
      this.w / 2 + (x - cam.x) * cam.z,
      this.h / 2 + (y - cam.y) * cam.z * cam.ky
    ];
  }

  drawWorld(){
    if (!this.assets.world) return;
    this.g.drawImage(
      this.assets.world,
      -this.assets.worldW / 2,
      -this.assets.worldH / 2
    );
  }

  /* ------------------------------------------------------------------ */
  /* Ground telegraph decals (shape + symbol + color, matching HIT)      */
  /* ------------------------------------------------------------------ */
  drawDecal(e){
    const g = this.g;
    const p = Math.max(0, Math.min(1, e.tm / (e.du || 1)));
    const c = COL[e.at] || COL.std;
    const nearImpact = (e.du - e.tm) <= 12;
    g.save();
    g.translate(e.x, e.y);
    g.rotate(e.lk);
    g.lineWidth = e.at === 'std' ? 2.5 : (nearImpact ? 4.2 : 3.4);
    g.strokeStyle = `rgba(${c}, ${0.72 + 0.28 * p})`;
    g.fillStyle = `rgba(${c}, ${0.10 + 0.34 * p})`;

    if (e.at === 'thr') {
      const len = HIT.thr.len;
      const hw = HIT.thr.width;
      g.strokeRect(0, -hw, len, hw * 2);
      g.fillRect(0, -hw, len * p, hw * 2);
      // Forward arrowhead corridor chevron
      g.beginPath();
      g.moveTo(len - 20, -hw);
      g.lineTo(len + 24, 0);
      g.lineTo(len - 20, hw);
      g.closePath();
      g.stroke();
      if (p > 0.65) {
        g.fillStyle = `rgba(${c}, ${0.22 + 0.35 * p})`;
        g.fill();
      }
      // Mid-corridor chevrons for non-color readability
      g.lineWidth = 2;
      [0.32, 0.62].forEach(frac => {
        const cx = len * frac;
        g.beginPath();
        g.moveTo(cx - 8, -hw * 0.45);
        g.lineTo(cx + 8, 0);
        g.lineTo(cx - 8, hw * 0.45);
        g.stroke();
      });
    } else if (e.at === 'swp') {
      const r = HIT.swp.r;
      const half = HIT.swp.half;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -half, half); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * p, -half, half); g.closePath(); g.fill();
      // Dashed inner band reinforcing "hop over low sweep"
      g.save();
      g.setLineDash([10, 8]);
      g.lineWidth = 2.2;
      g.beginPath(); g.arc(0, 0, r * 0.72, -half, half); g.stroke();
      g.beginPath(); g.arc(0, 0, r * 0.45, -half, half); g.stroke();
      g.restore();
    } else if (e.at === 'grab') {
      const r = HIT.grab.r;
      g.beginPath(); g.arc(0, 0, r, 0, PI2); g.stroke();
      g.beginPath(); g.arc(0, 0, r * p, 0, PI2); g.fill();
      // Hexagon inset + center X to clearly differentiate un-blockable grabs
      g.lineWidth = 2.6;
      drawPolygon(g, 6, r * 0.62, Math.PI / 6);
      g.stroke();
      drawPolygon(g, 6, 22, Math.PI / 6);
      g.stroke();
      g.beginPath();
      g.moveTo(-10, -10); g.lineTo(10, 10);
      g.moveTo(10, -10); g.lineTo(-10, 10);
      g.stroke();
    } else {
      // Standard deflectable strike: crisp white outline, minimal fill
      const r = HIT.std.r;
      const half = HIT.std.half;
      g.fillStyle = `rgba(${c}, ${0.04 + 0.14 * p})`;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -half, half); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * p, -half, half); g.closePath(); g.fill();
      g.lineWidth = 1.8;
      g.beginPath(); g.arc(0, 0, r * (0.88 + (nearImpact ? 0.06 : 0)), -half, half); g.stroke();
    }
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Player-foot timing cue when an attack is about to connect           */
  /* ------------------------------------------------------------------ */
  drawTimingCue(world, cam){
    const P = world.player;
    if (P.hp <= 0) return;
    let best = null;
    let minRem = 999;
    world.enemies.forEach(e => {
      if (e.dead || e.st !== 't') return;
      const rem = e.du - e.tm;
      if (rem > 14 || rem < 0) return;
      if (hitTest(P.x, P.y, enemyHitbox(e)) && rem < minRem) {
        minRem = rem;
        best = e;
      }
    });
    if (!best) return;
    const g = this.g;
    const s = this.toScreen(P.x, P.y, cam);
    const p = 1 - minRem / 14;
    const c = COL[best.at] || COL.std;
    const ringR = (54 - p * 26) * cam.z;
    g.save();
    g.translate(s[0], s[1]);
    g.strokeStyle = `rgba(${c}, ${0.55 + 0.45 * p})`;
    g.lineWidth = (minRem <= 5 ? 3.5 : 2.2) * cam.z;
    g.beginPath();
    g.ellipse(0, 0, ringR, ringR * cam.ky, 0, 0, PI2);
    g.stroke();
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Off-screen enemy edge chevrons                                      */
  /* ------------------------------------------------------------------ */
  drawOffscreenIndicators(world, cam){
    const g = this.g;
    const pad = 28;
    world.enemies.forEach(e => {
      if (e.dead) return;
      const s = this.toScreen(e.x, e.y, cam);
      if (s[0] >= 12 && s[0] <= this.w - 12 && s[1] >= 12 && s[1] <= this.h - 12) return;
      const dx = s[0] - this.w / 2;
      const dy = s[1] - this.h / 2;
      const ang = Math.atan2(dy, dx);
      const scale = Math.min(
        (this.w / 2 - pad) / Math.max(1, Math.abs(dx)),
        (this.h / 2 - pad) / Math.max(1, Math.abs(dy))
      );
      const ix = this.w / 2 + dx * scale;
      const iy = this.h / 2 + dy * scale;
      const telegraphing = e.st === 't';
      const col = telegraphing
        ? `rgb(${COL[e.at] || COL.thr})`
        : (e.k === 'boss' ? '#e2a63c' : '#d8cfbf');
      g.save();
      g.translate(ix, iy);
      g.rotate(ang);
      g.fillStyle = col;
      g.strokeStyle = 'rgba(0,0,0,0.75)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(11, 0);
      g.lineTo(-7, -7);
      g.lineTo(-3, 0);
      g.lineTo(-7, 7);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Boss lantern fire hazards (fixed warning vs active state!)          */
  /* ------------------------------------------------------------------ */
  drawHazards(world){
    if (!world.hazards || !world.hazards.length) return;
    const g = this.g;
    const now = this.time * 0.08;
    world.hazards.forEach(h => {
      g.save();
      g.translate(h.x, h.y);
      const warning = h.t < h.warn;
      if (warning) {
        const p = Math.max(0.05, Math.min(1, h.t / (h.warnMax || h.warn || 42)));
        g.strokeStyle = `rgba(255, 130, 52, ${0.45 + 0.5 * p})`;
        g.lineWidth = 2.6;
        g.setLineDash([8, 6]);
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.stroke();
        g.setLineDash([]);
        g.fillStyle = `rgba(255, 100, 30, ${0.08 + 0.22 * p})`;
        g.beginPath(); g.arc(0, 0, h.r * p, 0, PI2); g.fill();
      } else {
        const remain = Math.max(0, (h.warn + h.life) - h.t);
        const fade = remain < 30 ? remain / 30 : 1;
        const pulse = SET.reducedMotion ? 0.9 : (0.78 + 0.22 * Math.sin(now + h.x * 0.1));
        const gr = g.createRadialGradient(0, 0, 4, 0, 0, h.r);
        gr.addColorStop(0, `rgba(255, 214, 108, ${0.62 * pulse * fade})`);
        gr.addColorStop(0.55, `rgba(235, 92, 32, ${0.46 * pulse * fade})`);
        gr.addColorStop(1, 'rgba(180, 35, 15, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.fill();
        g.strokeStyle = `rgba(255, 145, 58, ${0.55 * pulse * fade})`;
        g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.stroke();
      }
      g.restore();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Depth-sorted props                                                  */
  /* ------------------------------------------------------------------ */
  drawProp(prop, cam, t){
    const g = this.g;
    const s = this.toScreen(prop.x, prop.y, cam);
    const z = cam.z;
    if (s[0] < -400 || s[0] > this.w + 400 || s[1] < -500 || s[1] > this.h + 400) return;

    if (prop.t === 'tree') {
      const img = this.assets.trees && this.assets.trees[prop.v];
      if (!img) return;
      const sc = prop.s * z;
      const w = img.width * sc;
      const h = img.height * sc;
      g.drawImage(img, s[0] - w * 0.5, s[1] - h * 0.96, w, h);
    } else if (prop.t === 'o') {
      const sc = z * 1.15;
      g.save();
      g.translate(s[0], s[1]);
      g.scale(sc, sc);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.beginPath(); g.ellipse(0, 8, 128, 22, 0, 0, PI2); g.fill();
      g.fillStyle = '#7e1a14';
      g.fillRect(-76, -186, 20, 190);
      g.fillRect(56, -186, 20, 190);
      g.fillStyle = '#2d2824';
      g.fillRect(-80, -14, 28, 18);
      g.fillRect(52, -14, 28, 18);
      g.fillStyle = '#8b1e16';
      g.fillRect(-102, -146, 204, 15);
      g.fillStyle = '#1b1410';
      g.fillRect(-14, -180, 28, 38);
      g.strokeStyle = '#d4a24a';
      g.lineWidth = 2;
      g.strokeRect(-14, -180, 28, 38);
      g.fillStyle = '#992118';
      g.fillRect(-122, -196, 244, 18);
      g.fillStyle = '#1b1410';
      g.fillRect(-126, -206, 252, 11);
      g.restore();
    } else if (prop.t === 'l') {
      const sc = z;
      const flick = SET.reducedMotion ? 0.95 : (0.85 + 0.15 * Math.sin(t * 0.08 + prop.ph));
      g.save();
      g.translate(s[0], s[1]);
      g.scale(sc, sc);
      g.fillStyle = 'rgba(0,0,0,0.42)';
      g.beginPath(); g.ellipse(0, 2, 18, 9, 0, 0, PI2); g.fill();
      g.fillStyle = '#4e463e';
      g.fillRect(-8, -42, 16, 44);
      g.fillStyle = '#3b342d';
      g.fillRect(-15, -6, 30, 8);
      g.fillRect(-15, -48, 30, 7);
      g.fillStyle = '#26201a';
      g.fillRect(-11, -66, 22, 18);
      g.fillStyle = `rgba(255, 198, 102, ${0.9 * flick})`;
      g.fillRect(-6, -63, 12, 12);
      g.fillStyle = '#4a4239';
      g.beginPath();
      g.moveTo(-22, -66); g.lineTo(0, -84); g.lineTo(22, -66);
      g.closePath(); g.fill();
      const gr = g.createRadialGradient(0, -57, 2, 0, -57, 74 * flick);
      gr.addColorStop(0, `rgba(255, 185, 92, ${0.34 * flick})`);
      gr.addColorStop(1, 'rgba(255, 150, 60, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, -57, 74 * flick, 0, PI2); g.fill();
      g.restore();
    } else if (prop.t === 'b') {
      const sc = prop.s * z;
      const sway = SET.reducedMotion ? 0 : Math.sin(t * 0.04 + prop.ph) * 6;
      g.save();
      g.translate(s[0], s[1]);
      g.scale(sc, sc);
      g.strokeStyle = '#2d231c';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -110); g.stroke();
      g.beginPath(); g.moveTo(0, -102); g.lineTo(24, -102); g.stroke();
      g.fillStyle = '#7e1a14';
      g.beginPath();
      g.moveTo(2, -100);
      g.lineTo(24, -100);
      g.quadraticCurveTo(26 + sway * 0.6, -62, 22 + sway, -24);
      g.lineTo(12 + sway, -32);
      g.lineTo(2 + sway * 0.8, -22);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(212,162,74,0.55)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(13 + sway * 0.35, -72, 5, 0, PI2);
      g.stroke();
      g.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Character sprite animation selection                                */
  /* ------------------------------------------------------------------ */
  pickSprite(ent, isPlayer){
    if (isPlayer) {
      // Priority: stun > hop > dodge > guard/deflect > attack > walk > idle
      const posesMeta = SPRITE_SHEETS.hero_poses;
      const posesImg = this.assets.getSheet('hero_poses');
      if (posesImg && posesMeta) {
        if (ent.stun > 0 || ent.hp <= 0 || (ent.flash > 0 && ent.at <= 0)) {
          return { img: posesImg, meta: posesMeta, frame: 3, height: 108, footPad: 8 };
        }
        if (ent.hop > 0) {
          return { img: posesImg, meta: posesMeta, frame: 2, height: 114, footPad: 12 };
        }
        if (ent.dd > 0) {
          return { img: posesImg, meta: posesMeta, frame: 1, height: 108, footPad: 8 };
        }
        if (ent.def > 0 || ent.gd) {
          return { img: posesImg, meta: posesMeta, frame: 0, height: 110, footPad: 8 };
        }
      }

      if (ent.at > 0 || ent.finishFx > 0) {
        const atkMeta = SPRITE_SHEETS.hero_attack;
        const atkImg = this.assets.getSheet('hero_attack');
        if (atkImg && atkMeta) {
          const p = 1 - ent.at / (ent.atMax || 16);
          const frame = ent.finishFx > 0 ? 3
            : ent.shock || ent.shockFx > 0 ? (ent.atPhase === 'startup' ? 1 : 4)
            : ent.atPhase === 'active' ? 2
            : Math.min(atkMeta.frames - 1, Math.floor(p * atkMeta.frames));
          // Slightly taller draw box so overhead raised katana keeps body height consistent
          return { img: atkImg, meta: atkMeta, frame, height: 118, footPad: 9 };
        }
      }

      const sheetName = ent.moving ? 'hero_walk' : 'hero_idle';
      const meta = SPRITE_SHEETS[sheetName];
      const img = this.assets.getSheet(sheetName);
      if (!img || !meta) return null;
      const frame = Math.floor(ent.moving ? ent.ph / 11 : (ent.animT || 0) * 0.14) % meta.frames;
      return { img, meta, frame, height: 108, footPad: 8 };
    }

    // Revenant uses its dedicated pixel-art sheet
    if (ent.k === 'revenant') {
      const meta = SPRITE_SHEETS.revenant_attack;
      const img = this.assets.getSheet('revenant_attack', 'ghost');
      if (!img || !meta) return null;
      let frame = 0;
      if (ent.st === 't') {
        frame = Math.min(meta.frames - 1, Math.floor((ent.tm / (ent.du || 1)) * meta.frames));
      } else if (ent.st === 'r') {
        frame = Math.min(meta.frames - 1, 5);
      } else {
        frame = ent.dead || ent.flash > 0 ? 5 : Math.floor(ent.moving ? ent.walkDistance / 7 : (ent.animT || 0) * 0.12) % 4;
      }
      return { img, meta, frame, height: 108, footPad: 6 };
    }

    const sprite = ENEMY_SPRITES[ent.k];
    if (sprite) {
      const [name, height, footPad] = sprite;
      const walking = ent.moving && (ent.st === 'a' || ent.st === 'p') && !ent.flash;
      const sheet = walking ? name + '_walk' : name;
      const img = this.assets.getSheet(sheet);
      const meta = SPRITE_SHEETS[sheet];
      if (img && meta) {
        let frame = 0;
        if (walking) frame = Math.floor(ent.walkDistance / 6) % meta.frames;
        else if (ent.st === 't') {
          frame = ent.k === 'boss' && ent.at === 'swp' ? 4 : ent.k === 'boss' && ent.at === 'grab' ? 3 : 1;
        } else if (ent.st === 'r' && ent.contact > 0) {
          frame = ent.k === 'boss' && ent.lastAttack === 'grab' ? 5 : 2;
        } else if (ent.dead || ent.st === 's' || ent.st === 'r' || ent.flash > 0) {
          frame = ent.k === 'boss' ? 5 : 3;
        } else if (ent.k === 'boss' && ent.phase === 2) {
          frame = 3;
        }
        return { img, meta, frame, height, footPad };
      }
    }

    const typeCfg = TYPES[ent.k] || TYPES.foot;
    const isAttacking = ent.st === 't' || ent.st === 'r';
    const sheetName = isAttacking ? 'villain_attack' : 'villain_idle';
    const meta = SPRITE_SHEETS[sheetName];
    const img = this.assets.getSheet(sheetName, typeCfg.tint);
    if (!img || !meta) return null;

    let frame = 0;
    if (ent.st === 't') {
      frame = Math.min(meta.frames - 2, Math.floor((ent.tm / (ent.du || 1)) * (meta.frames - 1)));
    } else if (ent.st === 'r') {
      frame = meta.frames - 1;
    } else {
      frame = Math.floor((ent.animT || ent.ph || 0) * (ent.moving ? 0.2 : 0.13)) % meta.frames;
    }
    return { img, meta, frame, height: 114, footPad: 9 };
  }

  /* ------------------------------------------------------------------ */
  /* Draw character (sprite sheet + death fade + effects + fallback)     */
  /* ------------------------------------------------------------------ */
  drawEntity(ent, cam, isPlayer){
    const g = this.g;
    const u = ent.sc || 1;
    const z = cam.z;
    const s = this.toScreen(ent.x, ent.y, cam);
    const fd = Math.cos(ent.fa) >= 0 ? 1 : -1;
    const lift = (ent.lift || 0) * z;

    // Ground contact shadow
    const deathFade = (!isPlayer && ent.dead && ent.deathT > 0)
      ? Math.max(0, Math.min(1, ent.deathT / (ent.k === 'boss' ? 46 : 26)))
      : 1;
    const shScale = Math.max(0.55, 1 - (ent.lift || 0) / 80);
    g.save();
    g.globalAlpha = deathFade;
    g.translate(s[0], s[1]);
    g.fillStyle = 'rgba(0,0,0,0.48)';
    g.beginPath();
    g.ellipse(0, 0, 22 * u * z * shScale, 11 * u * z * shScale, 0, 0, PI2);
    g.fill();
    g.restore();

    // Reviving revenant ghost puddle
    if (!isPlayer && ent.dead && ent.reviveT > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.2);
      g.save();
      g.translate(s[0], s[1]);
      g.strokeStyle = `rgba(120, 238, 220, ${0.4 + 0.5 * pulse})`;
      g.lineWidth = 2.5 * z;
      g.beginPath();
      g.ellipse(0, 0, 26 * z, 14 * z, 0, 0, PI2);
      g.stroke();
      g.fillStyle = `rgba(110, 230, 215, ${0.18 + 0.22 * pulse})`;
      g.fill();
      g.restore();
      return [s[0], s[1] - 50 * u * z];
    }

    // Hero shockwave ring
    if (isPlayer && ent.shockFx > 0) {
      const p = 1 - ent.shockFx / 26;
      g.save();
      g.translate(s[0], s[1]);
      g.strokeStyle = `rgba(255, 206, 98, ${1 - p})`;
      g.lineWidth = (7 - p * 4.5) * z;
      g.beginPath();
      g.ellipse(0, 0, (36 + p * 180) * z, (36 + p * 180) * z * cam.ky, 0, 0, PI2);
      g.stroke();
      g.restore();
    }

    // Ember Return golden pillar
    if (isPlayer && ent.revFx > 0) {
      const p = ent.revFx / 70;
      g.save();
      g.translate(s[0], s[1]);
      const gr = g.createRadialGradient(0, -40 * z, 6, 0, -40 * z, 96 * z);
      gr.addColorStop(0, `rgba(255, 224, 130, ${0.55 * p})`);
      gr.addColorStop(1, 'rgba(255, 140, 40, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, -40 * z, 96 * z, 0, PI2); g.fill();
      g.restore();
    }

    // Boss lantern aura
    if (!isPlayer && ent.k === 'boss' && !ent.dead) {
      const flick = SET.reducedMotion ? 0.9 : (0.72 + 0.28 * Math.sin(this.time * 0.14));
      const r = (ent.phase === 2 ? 72 : 52) * z;
      const col = ent.phase === 2 ? '255, 92, 42' : '240, 185, 85';
      g.save();
      g.translate(s[0], s[1] - 46 * u * z);
      const gr = g.createRadialGradient(0, 0, 4, 0, 0, r);
      gr.addColorStop(0, `rgba(${col}, ${0.32 * flick})`);
      gr.addColorStop(1, `rgba(${col}, 0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, r, 0, PI2); g.fill();
      g.restore();
    }

    // Telegraph outline ring around attacking enemy
    if (!isPlayer && !ent.dead && ent.st === 't') {
      const c = COL[ent.at] || COL.std;
      g.save();
      g.translate(s[0], s[1]);
      g.strokeStyle = `rgba(${c}, 0.78)`;
      g.lineWidth = (isPerilous(ent.at) ? 3.2 : 2) * z;
      g.beginPath();
      g.ellipse(0, 0, 28 * u * z, 15 * u * z, 0, 0, PI2);
      g.stroke();
      g.restore();
    }

    // Stagger aura
    if (!ent.dead && (ent.st === 's' || (isPlayer && ent.stun > 0))) {
      g.save();
      g.translate(s[0], s[1]);
      const col = isPlayer ? '255, 98, 82' : '232, 178, 72';
      g.strokeStyle = `rgba(${col}, 0.9)`;
      g.lineWidth = 2.8 * z;
      g.beginPath();
      g.ellipse(0, 0, 31 * u * z, 16 * u * z, 0, 0, PI2);
      g.stroke();
      g.restore();
    }

    // Character sprite (single cropped frame, crisp pixel-art scaling)
    const pick = this.pickSprite(ent, isPlayer);
    const drawH = (pick ? pick.height : 96) * u * z;
    if (pick) {
      const { img, meta, frame, footPad } = pick;
      const drawW = drawH * (meta.fw / meta.fh);
      g.save();
      g.translate(s[0], s[1] - lift + (1 - deathFade) * 18 * z);
      g.globalAlpha = deathFade;
      if (ent.flash > 0 && !SET.reducedFlash) g.globalAlpha *= 0.82;
      if (isPlayer && ent.dd > 0) g.globalAlpha *= 0.72;
      if (!isPlayer && ent.dead && ent.deathT > 0) {
        g.rotate(fd * (1 - deathFade) * 0.93);
      } else if (isPlayer && ent.hp <= 0) {
        g.rotate(fd * 0.65);
      } else if (isPlayer && ent.at > 0 && !SET.reducedMotion) {
        g.rotate(fd * 0.04 * Math.sin((1 - ent.at / (ent.atMax || 16)) * Math.PI));
      } else if (!isPlayer && ent.st === 's' && !SET.reducedMotion) {
        g.translate(Math.sin(this.time * 0.8) * 1.6, 0);
      } else if (!isPlayer && ENEMY_SPRITES[ent.k] && !SET.reducedMotion) {
        // Gentle stride bob when moving / breathing squash when idle
        if (ent.moving && ent.st !== 't' && ent.st !== 'r') {
          g.translate(0, -Math.abs(Math.sin((ent.walkDistance || 0) * 0.17)) * 4 * z);
        } else if (ent.st === 'i' || ent.st === 'p') {
          const breathe = 1 + Math.sin((ent.animT || 0) * 0.08) * 0.014;
          g.scale(1, breathe);
        }
      }
      g.scale(fd, 1);
      g.imageSmoothingEnabled = false;
      g.drawImage(
        img,
        frame * meta.fw, 0, meta.fw, meta.fh,
        -drawW / 2, -drawH + footPad * u * z, drawW, drawH
      );
      g.restore();
    } else {
      g.save();
      g.globalAlpha = deathFade;
      this.drawFallbackEntity(ent, cam, isPlayer, g, fd, u * z, s, lift);
      g.restore();
    }

    // Pre-impact weapon anticipation glint (watch the enemy silhouette, not just decals!)
    if (!isPlayer && !ent.dead && ent.st === 't') {
      const rem = (ent.du || 34) - (ent.tm || 0);
      if (rem <= 11 && rem >= 0) {
        const gp = 1 - rem / 11;
        const gx = s[0] + fd * (ent.k === 'lance' ? 38 : 20) * u * z;
        const gy = s[1] - drawH * (ent.k === 'lance' ? 0.44 : 0.72);
        const rad = (10 + Math.sin(gp * Math.PI) * 14) * z;
        const col = ent.at === 'thr' ? '255,95,82' : (ent.at === 'swp' ? '255,196,76' : (ent.at === 'grab' ? '208,128,245' : '255,248,220'));
        g.save();
        g.translate(gx, gy);
        g.fillStyle = `rgba(${col}, ${SET.reducedFlash ? 0.65 : 0.95})`;
        g.beginPath();
        g.moveTo(0, -rad);
        g.lineTo(rad * 0.22, -rad * 0.22);
        g.lineTo(rad, 0);
        g.lineTo(rad * 0.22, rad * 0.22);
        g.lineTo(0, rad);
        g.lineTo(-rad * 0.22, rad * 0.22);
        g.lineTo(-rad, 0);
        g.lineTo(-rad * 0.22, -rad * 0.22);
        g.closePath();
        g.fill();
        g.restore();
      }
    }

    // Hit flash glint overlay
    if (ent.flash > 0 && !SET.reducedFlash) {
      g.save();
      g.translate(s[0], s[1] - lift - drawH * 0.45);
      g.fillStyle = `rgba(255, 255, 255, ${Math.min(0.42, ent.flash * 0.065)})`;
      g.beginPath(); g.arc(0, 0, 26 * u * z, 0, PI2); g.fill();
      g.restore();
    }

    // Tapered player sword slash trail
    if (isPlayer && ent.at > 0) {
      const max = ent.atMax || 16;
      const p = 1 - ent.at / max;
      const sweepStart = ent.fa - 1.25;
      const sweepCur = sweepStart + p * 2.5;
      g.save();
      g.translate(s[0], s[1] - lift - 36 * z);
      g.scale(1, cam.ky * 0.9);
      g.lineCap = 'round';
      // Outer soft glow trail
      g.strokeStyle = ent.shock
        ? `rgba(255, 190, 74, ${0.72 * (1 - p * 0.45)})`
        : `rgba(186, 214, 255, ${0.55 * (1 - p * 0.55)})`;
      g.lineWidth = (ent.shock ? 22 : 13) * z * (1 - p * 0.4);
      g.beginPath();
      g.arc(0, 0, HIT.player.r * 0.86 * z, Math.max(sweepStart, sweepCur - 1.45), sweepCur);
      g.stroke();
      // Crisp bright steel edge
      g.strokeStyle = ent.shock
        ? `rgba(255, 244, 200, ${0.95 * (1 - p * 0.45)})`
        : `rgba(248, 252, 255, ${0.94 * (1 - p * 0.5)})`;
      g.lineWidth = (ent.shock ? 7 : 4.2) * z * (1 - p * 0.4);
      g.beginPath();
      g.arc(0, 0, HIT.player.r * 0.88 * z, Math.max(sweepStart, sweepCur - 0.9), sweepCur);
      g.stroke();
      g.restore();
    }

    // Deflect / Guard arc glint
    if (isPlayer && (ent.def > 0 || ent.gd)) {
      g.save();
      const gx = s[0] + Math.cos(ent.fa) * 26 * z;
      const gy = s[1] - lift - 38 * z + Math.sin(ent.fa) * 14 * z;
      g.strokeStyle = ent.def > 7 ? 'rgba(255, 242, 176, 0.95)' : 'rgba(210, 225, 255, 0.72)';
      g.lineWidth = (ent.def > 0 ? 4.2 : 2.5) * z;
      g.beginPath();
      g.arc(gx, gy, (ent.def > 0 ? 15 : 10) * z, ent.fa - 1.0, ent.fa + 1.0);
      g.stroke();
      g.restore();
    }

    // Enemy health bar beneath feet
    if (!isPlayer && !ent.dead && ent.k !== 'boss') {
      const maxHp = ent.mhp || 100;
      const bw = 46 * Math.max(0.85, Math.min(1.2, z));
      const bh = 5;
      const bx = s[0] - bw / 2;
      const by = s[1] + 10 * z;
      g.fillStyle = 'rgba(0,0,0,0.65)';
      g.fillRect(bx, by, bw, bh);
      g.fillStyle = '#a8231b';
      g.fillRect(bx, by, bw * Math.max(0, Math.min(1, ent.hp / maxHp)), bh);
    }

    return [s[0], s[1] - lift - drawH + 6 * z];
  }

  drawFallbackEntity(ent, cam, isPlayer, g, fd, sc, s, lift){
    const pal = isPlayer ? PAL.player : (PAL[ent.k] || PAL.foot);
    const bob = SET.reducedMotion ? 0 : Math.sin((ent.ph || 0) * 0.5) * 1.2;
    g.save();
    g.translate(s[0], s[1] - lift);
    g.scale(fd * sc, sc);
    g.fillStyle = pal.coat || pal.body;
    g.beginPath();
    g.moveTo(-11, -34 + bob); g.lineTo(11, -34 + bob);
    g.lineTo(14, -4); g.lineTo(-14, -4);
    g.closePath(); g.fill();
    g.fillStyle = pal.sash;
    g.fillRect(-12, -16 + bob, 24, 5);
    g.fillStyle = pal.head;
    g.beginPath(); g.arc(1, -46 + bob, 7.5, 0, PI2); g.fill();
    g.strokeStyle = pal.weapon;
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(4, -28 + bob); g.lineTo(36, -34 + bob); g.stroke();
    g.restore();
  }

  /* Enemy telegraph/stagger marker above head (symbol + color) */
  drawMark(ent, cam, top){
    const g = this.g;
    if (ent.dead) return;
    if (ent.st === 's') {
      const pulse = SET.reducedMotion ? 1 : (1 + 0.16 * Math.sin(this.time * 0.25));
      g.save();
      g.translate(top[0], top[1] - 24);
      g.scale(pulse, pulse);
      g.fillStyle = '#d4a24a';
      g.beginPath(); g.arc(0, 0, 10, 0, PI2); g.fill();
      g.fillStyle = '#a8231b';
      g.beginPath(); g.arc(0, 0, 5, 0, PI2); g.fill();
      g.restore();
    } else if (ent.st === 't' && isPerilous(ent.at)) {
      const c = COL[ent.at] || COL.thr;
      const cue = attackCue(ent.at);
      g.save();
      g.textAlign = 'center';
      g.fillStyle = `rgb(${c})`;
      g.shadowColor = 'rgba(0,0,0,0.9)';
      g.shadowBlur = 6;
      g.font = 'bold 24px Georgia';
      g.fillText(`${cue.kanji}`, top[0], top[1] - 24);
      g.font = 'bold 12px Georgia';
      g.fillText(cue.sym, top[0], top[1] - 10);
      g.restore();
    }
  }

  drawBars(ent, cam, top){
    const g = this.g;
    if (ent.dead || ent.k === 'boss' || ent.po <= 0) return;
    const w = 48;
    const x = top[0] - w / 2;
    const y = top[1] - 8;
    g.fillStyle = 'rgba(0,0,0,0.65)';
    g.fillRect(x, y, w, 4.5);
    g.fillStyle = ent.st === 's' ? '#d4a24a' : '#e8d9a0';
    g.fillRect(x, y, w * Math.min(1, ent.po / 100), 4.5);
  }

  /* ------------------------------------------------------------------ */
  /* Screen-space FX (particles, damage numbers, combat text)            */
  /* ------------------------------------------------------------------ */
  drawParticles(world, cam){
    const g = this.g;
    if (!world.particles) return;
    world.particles.forEach(p => {
      const s = this.toScreen(p.x, p.y, cam);
      const y = s[1] - p.z * cam.z;
      const a = Math.max(0, 1 - p.life / p.maxLife);
      g.save();
      g.globalAlpha = p.kind === 'dust' ? a * 0.45 : a;
      if (p.kind === 'spark') {
        g.strokeStyle = p.color;
        g.lineWidth = Math.max(1.2, p.size * cam.z);
        g.beginPath();
        g.moveTo(s[0], y);
        g.lineTo(
          s[0] - p.vx * 2.5 * cam.z,
          y - (p.vy * cam.ky - p.vz) * 2.5 * cam.z
        );
        g.stroke();
      } else {
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(s[0], y, Math.max(1, p.size * cam.z), 0, PI2);
        g.fill();
      }
      g.restore();
    });
  }

  drawDamageNumbers(world, cam){
    if (!SET.dmg || !world.damageNumbers) return;
    const g = this.g;
    world.damageNumbers.forEach(d => {
      const s = this.toScreen(d.x, d.y, cam);
      const a = Math.max(0, 1 - d.life / (d.maxLife || 42));
      g.save();
      g.globalAlpha = a;
      g.fillStyle = d.h ? '#ff6a5a' : '#f4e9c8';
      g.font = 'bold ' + (d.h ? 20 : 15) + 'px Georgia';
      g.textAlign = 'center';
      g.shadowColor = 'rgba(0,0,0,0.85)';
      g.shadowBlur = 4;
      g.fillText(Math.round(d.v), s[0], s[1] - 64 * cam.z + d.offset * cam.z);
      g.restore();
    });
  }

  drawTexts(world, cam){
    if (!world.texts) return;
    const g = this.g;
    world.texts.forEach(t => {
      const s = this.toScreen(t.x, t.y, cam);
      const a = Math.max(0, 1 - t.life / t.maxLife);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = t.color;
      g.font = 'bold 16px Georgia';
      g.textAlign = 'center';
      g.shadowColor = 'rgba(0,0,0,0.85)';
      g.shadowBlur = 5;
      g.fillText(t.text, s[0], s[1] - 18 - t.life * 0.4);
      g.restore();
    });
  }

  drawAtmosphere(world){
    const g = this.g;
    const mist = g.createLinearGradient(0, this.h * 0.52, 0, this.h);
    mist.addColorStop(0, 'rgba(22, 16, 12, 0)');
    mist.addColorStop(1, 'rgba(34, 22, 18, 0.28)');
    g.fillStyle = mist;
    g.fillRect(0, this.h * 0.52, this.w, this.h * 0.48);
    if (!world.leaves || SET.reducedMotion) return;
    world.leaves.forEach(l => {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.r);
      g.fillStyle = l.c;
      g.globalAlpha = 0.74;
      g.beginPath();
      g.ellipse(0, 0, l.s, l.s * 0.48, 0, 0, PI2);
      g.fill();
      g.restore();
    });
  }

  drawBanner(world){
    if (!world.msg || world.msgT <= 0) return;
    const g = this.g;
    const a = Math.max(0, Math.min(1, world.msgT / 35, (175 - world.msgT) / 25));
    if (a <= 0) return;
    g.save();
    g.globalAlpha = a;
    g.textAlign = 'center';
    g.fillStyle = '#f4e9dc';
    g.font = '32px Georgia';
    g.shadowColor = 'rgba(0,0,0,0.9)';
    g.shadowBlur = 12;
    g.fillText(world.msg, this.w / 2, this.h * 0.24);
    if (world.msgSub) {
      g.fillStyle = '#d4a24a';
      g.font = 'italic 15px Georgia';
      g.fillText(world.msgSub, this.w / 2, this.h * 0.24 + 26);
    }
    g.restore();
  }

  drawMinimap(world){
    const g = this.g;
    const P = world.player;
    const R = Math.min(72, this.w * 0.14);
    const cx = this.w - R - 16;
    const cy = this.h - R - 16;
    const sc = R / 540;

    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, PI2); g.clip();
    const mg = g.createRadialGradient(cx, cy, 2, cx, cy, R);
    mg.addColorStop(0, '#2a241d');
    mg.addColorStop(1, '#14100c');
    g.fillStyle = mg;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.strokeStyle = 'rgba(150, 40, 30, 0.5)';
    g.lineWidth = 1;
    [110, 250, 400].forEach(q => {
      g.beginPath(); g.arc(cx, cy, q * sc, 0, PI2); g.stroke();
    });
    if (world.hazards) {
      world.hazards.forEach(h => {
        g.fillStyle = h.t < h.warn ? 'rgba(255, 165, 60, 0.35)' : 'rgba(255, 90, 35, 0.6)';
        g.beginPath(); g.arc(cx + h.x * sc, cy + h.y * sc, Math.max(2, h.r * sc), 0, PI2); g.fill();
      });
    }
    world.enemies.forEach(e => {
      if (e.dead && e.reviveT <= 0) return;
      g.fillStyle = e.k === 'boss' ? '#e2a63c' : (e.k === 'revenant' ? '#7fd8cc' : '#d8cfbf');
      g.beginPath();
      g.arc(cx + e.x * sc, cy + e.y * sc, e.k === 'boss' ? 4 : 2.6, 0, PI2);
      g.fill();
    });
    g.fillStyle = '#d83a2c';
    g.beginPath();
    g.arc(cx + P.x * sc, cy + P.y * sc, 3.4, 0, PI2);
    g.fill();
    g.restore();
    g.strokeStyle = '#d4a24a';
    g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, R, 0, PI2); g.stroke();
  }

  drawTips(world){
    if (world.mode !== 'standard' || world.t >= 1500) return;
    const g = this.g;
    const tips = [
      'White outline (◇): tap Right Click just before impact to deflect.',
      'Crimson arrow (▲): dodge toward the foe with Space to counter.',
      'Amber arc (⌒): press Shift to hop over the sweep.',
      'Violet hexagon (⬡): dodge away — grabs cannot be blocked.'
    ];
    const tt = world.t % 375;
    const a = Math.max(0, Math.min(1, tt / 30, (375 - tt) / 30));
    if (a <= 0) return;
    const text = tips[(world.t / 375 | 0) % 4];
    const R = Math.min(72, this.w * 0.14);
    const mapLeft = this.w - R * 2 - 16;
    const mapCy = this.h - R - 16;
    const gap = 12;
    const rightLimit = mapLeft - gap;
    const centeredMax = this.w - 2 * (this.w - rightLimit);
    g.save();
    g.globalAlpha = a;
    g.fillStyle = '#d4a24a';
    g.font = 'italic 15px Georgia';
    if (g.measureText(text).width <= centeredMax) {
      g.textAlign = 'center';
      g.fillText(text, this.w / 2, this.h - 68);
    } else {
      const fontSize = this.w < 560 ? 13 : 15;
      const lineHeight = fontSize + 4;
      const leftPad = 16;
      const maxWidth = Math.max(100, rightLimit - leftPad);
      g.font = `italic ${fontSize}px Georgia`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const lines = [];
      let line = '';
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (line && g.measureText(next).width > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      if (line) lines.push(line);
      const startY = mapCy - ((lines.length - 1) * lineHeight) / 2;
      lines.forEach((l, i) => g.fillText(l, leftPad, startY + i * lineHeight, maxWidth));
    }
    g.restore();
  }

  drawEndStats(){}

  /* ------------------------------------------------------------------ */
  /* Main in-game render                                                 */
  /* ------------------------------------------------------------------ */
  draw(world){
    this.time++;
    const g = this.g;
    const P = world.player;
    const cam = world.camera;

    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, this.w, this.h);

    const shakeMult = SET.reducedMotion ? 0 : SET.shake;
    const sx = world.shake > 0.3 ? (Math.random() - 0.5) * world.shake * shakeMult : 0;
    const sy = world.shake > 0.3 ? (Math.random() - 0.5) * world.shake * shakeMult : 0;

    // World-space pass: arena floor, fire hazards, telegraph decals
    g.save();
    g.translate(this.w / 2 + sx, this.h / 2 + sy);
    g.scale(cam.z, cam.z * cam.ky);
    g.translate(-cam.x, -cam.y);
    this.drawWorld();
    this.drawHazards(world);
    world.enemies.forEach(e => {
      if (!e.dead && e.st === 't') this.drawDecal(e);
    });
    g.restore();

    // Screen-space depth-sorted pass: props + player + enemies
    g.save();
    g.translate(sx, sy);
    this.drawTimingCue(world, cam);

    const drawables = [];
    if (this.assets.props) {
      this.assets.props.forEach(prop => {
        drawables.push({ y: prop.y, kind: 'prop', prop });
      });
    }
    world.enemies.forEach(e => {
      if (e.dead && e.reviveT <= 0 && e.deathT <= 0) return;
      drawables.push({ y: e.y, kind: 'enemy', ent: e });
    });
    drawables.push({ y: P.y, kind: 'player', ent: P });
    drawables.sort((a, b) => a.y - b.y);

    drawables.forEach(d => {
      if (d.kind === 'prop') {
        this.drawProp(d.prop, cam, this.time);
      } else if (d.kind === 'player') {
        this.drawEntity(d.ent, cam, true);
      } else {
        const top = this.drawEntity(d.ent, cam, false);
        this.drawMark(d.ent, cam, top);
        this.drawBars(d.ent, cam, top);
      }
    });

    this.drawParticles(world, cam);
    this.drawDamageNumbers(world, cam);
    this.drawTexts(world, cam);
    g.restore();

    this.present(world);
    if (SET.atm) this.drawAtmosphere(world);
    this.drawOffscreenIndicators(world, cam);
    this.drawBanner(world);
    this.drawMinimap(world);
    this.drawTips(world);
  }

  /* ------------------------------------------------------------------ */
  /* Menu attractor                                                      */
  /* ------------------------------------------------------------------ */
  drawAttractor(t, cam){
    this.time = t;
    const g = this.g;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, this.w, this.h);

    g.save();
    g.translate(this.w / 2, this.h / 2);
    g.scale(cam.z, cam.z * cam.ky);
    g.translate(-cam.x, -cam.y);
    this.drawWorld();
    g.restore();

    const drawables = [];
    if (this.assets.props) {
      this.assets.props.forEach(prop => {
        drawables.push({ y: prop.y, kind: 'prop', prop });
      });
    }
    const boss = {
      x: 150, y: -35, fa: Math.PI, wa: Math.PI, ph: t * 0.08, animT: t * 0.9,
      sc: 1.2, lift: 0, st: 'i', k: 'boss', hp: 180, mhp: 180, po: 0, moving: false, phase: 1, dead: false
    };
    const hero = {
      x: -40, y: 80, fa: 0, wa: 0, ph: t * 0.08, animT: t * 0.9,
      sc: 1.0, lift: 0, st: 'i', k: 'player', hp: 100, maxHp: 100, po: 0, moving: false, dead: false
    };
    drawables.push({ y: boss.y, kind: 'enemy', ent: boss });
    drawables.push({ y: hero.y, kind: 'player', ent: hero });
    drawables.sort((a, b) => a.y - b.y);
    drawables.forEach(d => {
      if (d.kind === 'prop') this.drawProp(d.prop, cam, t);
      else this.drawEntity(d.ent, cam, d.kind === 'player');
    });

    this.present({ shake: 0, flash: 0, lowHpTint: 0 });
  }

  present(world){
    const g = this.g;
    const vg = g.createRadialGradient(
      this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.35,
      this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.92
    );
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    g.fillStyle = vg;
    g.fillRect(0, 0, this.w, this.h);
    if (world.lowHpTint > 0) {
      g.fillStyle = `rgba(168, 35, 27, ${0.07 + 0.08 * world.lowHpTint})`;
      g.fillRect(0, 0, this.w, this.h);
    }
    if (world.flash > 0) {
      const cap = SET.reducedFlash ? 0.14 : 0.42;
      g.fillStyle = `rgba(255, 248, 232, ${(world.flash / 14) * cap})`;
      g.fillRect(0, 0, this.w, this.h);
    }
  }
}
