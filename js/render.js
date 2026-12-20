/**
 * Hollow Meridian — renderer.
 * Draws the painted autumn arena, depth-sorted props (trees, stone lanterns,
 * war banners, torii), ground hit-zone decals matching combat.js, animated
 * WebP sprite sheets from assets/sprites/ (with tinted enemy archetypes and
 * procedural fallbacks), slash/shockwave VFX, particles, damage numbers,
 * atmospheric mist & leaves, wave banner, minimap, tips, and end stats.
 */
import { PI2, ATK, COL, PAL, TYPES } from './entities.js';
import { HIT, isPerilous } from './combat.js';
import { SPRITE_SHEETS } from './sprite-manifest.js';
import { SET } from './settings.js';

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

  /* world coordinate -> screen coordinate */
  toScreen(x, y, cam){
    return [
      this.w / 2 + (x - cam.x) * cam.z,
      this.h / 2 + (y - cam.y) * cam.z * cam.ky
    ];
  }

  /* ------------------------------------------------------------------ */
  /* World background canvas                                             */
  /* ------------------------------------------------------------------ */
  drawWorld(){
    if (!this.assets.world) return;
    this.g.drawImage(
      this.assets.world,
      -this.assets.worldW / 2,
      -this.assets.worldH / 2
    );
  }

  /* ------------------------------------------------------------------ */
  /* Ground telegraph decals (world-space, matching HIT geometry)        */
  /* ------------------------------------------------------------------ */
  drawDecal(e){
    const g = this.g;
    const p = Math.max(0, Math.min(1, e.tm / (e.du || 1)));
    const c = COL[e.at] || COL.std;
    g.save();
    g.translate(e.x, e.y);
    g.rotate(e.lk);
    g.lineWidth = e.at === 'std' ? 2.6 : 3.4;
    g.strokeStyle = `rgba(${c}, ${0.72 + 0.28 * p})`;
    g.fillStyle = `rgba(${c}, ${0.10 + 0.34 * p})`;

    if (e.at === 'thr') {
      const len = HIT.thr.len;
      const hw = HIT.thr.width;
      g.strokeRect(0, -hw, len, hw * 2);
      g.fillRect(0, -hw, len * p, hw * 2);
      g.beginPath();
      g.moveTo(len - 18, -hw); g.lineTo(len + 22, 0); g.lineTo(len - 18, hw);
      g.stroke();
    } else if (e.at === 'swp') {
      const r = HIT.swp.r;
      const half = HIT.swp.half;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -half, half); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * p, -half, half); g.closePath(); g.fill();
    } else if (e.at === 'grab') {
      const r = HIT.grab.r;
      g.beginPath(); g.arc(0, 0, r, 0, PI2); g.stroke();
      g.beginPath(); g.arc(0, 0, r * p, 0, PI2); g.fill();
      g.beginPath(); g.arc(0, 0, 28, 0, PI2); g.stroke();
    } else {
      const r = HIT.std.r;
      const half = HIT.std.half;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -half, half); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * p, -half, half); g.closePath(); g.fill();
    }
    g.restore();
  }

  drawHazards(world){
    if (!world.hazards || !world.hazards.length) return;
    const g = this.g;
    const now = this.time * 0.08;
    world.hazards.forEach(h => {
      g.save();
      g.translate(h.x, h.y);
      if (h.warn > 0) {
        const p = 1 - h.warn / (h.warnMax || 42);
        g.strokeStyle = `rgba(255, 130, 52, ${0.45 + 0.5 * p})`;
        g.lineWidth = 2.5;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.stroke();
        g.fillStyle = `rgba(255, 100, 30, ${0.08 + 0.16 * p})`;
        g.beginPath(); g.arc(0, 0, h.r * Math.max(0.05, p), 0, PI2); g.fill();
      } else {
        const pulse = 0.78 + 0.22 * Math.sin(now + h.x * 0.1);
        const gr = g.createRadialGradient(0, 0, 4, 0, 0, h.r);
        gr.addColorStop(0, `rgba(255, 210, 100, ${0.55 * pulse})`);
        gr.addColorStop(0.55, `rgba(235, 92, 32, ${0.42 * pulse})`);
        gr.addColorStop(1, 'rgba(180, 35, 15, 0)');
        g.fillStyle = gr;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.fill();
        g.strokeStyle = `rgba(255, 145, 58, ${0.55 * pulse})`;
        g.lineWidth = 2;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.stroke();
      }
      g.restore();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Depth-sorted props (screen-space anchored at prop world x, y)       */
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
      // Torii gate
      const sc = z * 1.15;
      g.save();
      g.translate(s[0], s[1]);
      g.scale(sc, sc);
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.beginPath(); g.ellipse(0, 8, 128, 22, 0, 0, PI2); g.fill();
      // Pillars
      g.fillStyle = '#7e1a14';
      g.fillRect(-76, -186, 20, 190);
      g.fillRect(56, -186, 20, 190);
      // Stone bases
      g.fillStyle = '#2d2824';
      g.fillRect(-80, -14, 28, 18);
      g.fillRect(52, -14, 28, 18);
      // Lower beam (nuki)
      g.fillStyle = '#8b1e16';
      g.fillRect(-102, -146, 204, 15);
      // Center tablet
      g.fillStyle = '#1b1410';
      g.fillRect(-14, -180, 28, 38);
      g.strokeStyle = '#d4a24a';
      g.lineWidth = 2;
      g.strokeRect(-14, -180, 28, 38);
      // Top beam (kasagi)
      g.fillStyle = '#992118';
      g.fillRect(-122, -196, 244, 18);
      g.fillStyle = '#1b1410';
      g.fillRect(-126, -206, 252, 11);
      g.restore();
    } else if (prop.t === 'l') {
      // Stone lantern
      const sc = z;
      const flick = 0.85 + 0.15 * Math.sin(t * 0.08 + prop.ph);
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
      // Firebox
      g.fillStyle = '#26201a';
      g.fillRect(-11, -66, 22, 18);
      g.fillStyle = `rgba(255, 198, 102, ${0.9 * flick})`;
      g.fillRect(-6, -63, 12, 12);
      // Roof
      g.fillStyle = '#4a4239';
      g.beginPath();
      g.moveTo(-22, -66); g.lineTo(0, -84); g.lineTo(22, -66);
      g.closePath(); g.fill();
      // Warm glow
      const gr = g.createRadialGradient(0, -57, 2, 0, -57, 74 * flick);
      gr.addColorStop(0, `rgba(255, 185, 92, ${0.34 * flick})`);
      gr.addColorStop(1, 'rgba(255, 150, 60, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, -57, 74 * flick, 0, PI2); g.fill();
      g.restore();
    } else if (prop.t === 'b') {
      // Waving war banner
      const sc = prop.s * z;
      const sway = Math.sin(t * 0.04 + prop.ph) * 6;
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
      const sheetName = ent.moving || ent.dd > 0 ? 'hero_walk' : 'hero_idle';
      const meta = SPRITE_SHEETS[sheetName];
      const img = this.assets.getSheet(sheetName);
      if (!img || !meta) return null;
      const speed = ent.dd > 0 ? 0.45 : (ent.moving ? 0.24 : 0.14);
      const frame = Math.floor((ent.animT || ent.ph || 0) * speed) % meta.frames;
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
        frame = Math.floor((ent.animT || ent.ph || 0) * 0.12) % 4;
      }
      return { img, meta, frame, height: 108, footPad: 6 };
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
  /* Draw character (sprite sheet + effects + fallback)                  */
  /* ------------------------------------------------------------------ */
  drawEntity(ent, cam, isPlayer){
    const g = this.g;
    const u = ent.sc || 1;
    const z = cam.z;
    const s = this.toScreen(ent.x, ent.y, cam);
    const fd = Math.cos(ent.fa) >= 0 ? 1 : -1;
    const lift = (ent.lift || 0) * z;

    // Ground contact shadow (shrinks when airborne)
    const shScale = Math.max(0.55, 1 - (ent.lift || 0) / 80);
    g.save();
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
      const p = 1 - ent.shockFx / 22;
      g.save();
      g.translate(s[0], s[1]);
      g.strokeStyle = `rgba(255, 206, 98, ${1 - p})`;
      g.lineWidth = (6 - p * 4) * z;
      g.beginPath();
      g.ellipse(0, 0, (40 + p * 170) * z, (40 + p * 170) * z * cam.ky, 0, 0, PI2);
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
    if (!isPlayer && ent.k === 'boss') {
      const flick = 0.72 + 0.28 * Math.sin(this.time * 0.14);
      const r = (ent.phase === 2 ? 68 : 50) * z;
      const col = ent.phase === 2 ? '255, 92, 42' : '240, 185, 85';
      g.save();
      g.translate(s[0], s[1] - 46 * u * z);
      const gr = g.createRadialGradient(0, 0, 4, 0, 0, r);
      gr.addColorStop(0, `rgba(${col}, ${0.30 * flick})`);
      gr.addColorStop(1, `rgba(${col}, 0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(0, 0, r, 0, PI2); g.fill();
      g.restore();
    }

    // Telegraph outline ring around attacking enemy
    if (!isPlayer && ent.st === 't') {
      const c = COL[ent.at] || COL.std;
      g.save();
      g.translate(s[0], s[1]);
      g.strokeStyle = `rgba(${c}, 0.72)`;
      g.lineWidth = (isPerilous(ent.at) ? 3.2 : 2) * z;
      g.beginPath();
      g.ellipse(0, 0, 28 * u * z, 15 * u * z, 0, 0, PI2);
      g.stroke();
      g.restore();
    }

    // Stagger aura
    if (ent.st === 's' || (isPlayer && ent.stun > 0)) {
      g.save();
      g.translate(s[0], s[1]);
      const col = isPlayer ? '255, 98, 82' : '232, 178, 72';
      g.strokeStyle = `rgba(${col}, 0.85)`;
      g.lineWidth = 2.6 * z;
      g.beginPath();
      g.ellipse(0, 0, 30 * u * z, 16 * u * z, 0, 0, PI2);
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
      g.translate(s[0], s[1] - lift);
      if (ent.flash > 0) g.globalAlpha = 0.78;
      if (isPlayer && ent.dd > 0) g.globalAlpha = 0.72;
      if (isPlayer && ent.at > 0) {
        // Subtle forward lunge lean during strikes
        g.rotate(fd * 0.08 * Math.sin((1 - ent.at / (ent.atMax || 16)) * Math.PI));
      }
      if (!isPlayer && ent.st === 's') {
        g.translate(Math.sin(this.time * 0.8) * 1.5, 0);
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
      this.drawFallbackEntity(ent, cam, isPlayer, g, fd, u * z, s, lift);
    }

    // Hit flash glint overlay
    if (ent.flash > 0) {
      g.save();
      g.translate(s[0], s[1] - lift - drawH * 0.45);
      g.fillStyle = `rgba(255, 255, 255, ${Math.min(0.45, ent.flash * 0.07)})`;
      g.beginPath(); g.arc(0, 0, 26 * u * z, 0, PI2); g.fill();
      g.restore();
    }

    // Player sword slash arc / deflect glint
    if (isPlayer && ent.at > 0) {
      const max = ent.atMax || 16;
      const p = 1 - ent.at / max;
      const sweepStart = ent.fa - 1.25;
      const sweepCur = sweepStart + p * 2.5;
      g.save();
      g.translate(s[0], s[1] - lift - 36 * z);
      g.scale(1, cam.ky * 0.9);
      g.strokeStyle = ent.shock
        ? `rgba(255, 206, 98, ${0.95 * (1 - p * 0.45)})`
        : `rgba(232, 240, 255, ${0.88 * (1 - p * 0.55)})`;
      g.lineWidth = (ent.shock ? 18 : 10) * z * (1 - p * 0.45);
      g.lineCap = 'round';
      g.beginPath();
      g.arc(0, 0, HIT.player.r * 0.86 * z, Math.max(sweepStart, sweepCur - 1.35), sweepCur);
      g.stroke();
      g.restore();
    }

    if (isPlayer && (ent.def > 0 || ent.gd)) {
      g.save();
      const gx = s[0] + Math.cos(ent.fa) * 26 * z;
      const gy = s[1] - lift - 38 * z + Math.sin(ent.fa) * 14 * z;
      g.strokeStyle = ent.def > 7 ? 'rgba(255, 242, 176, 0.95)' : 'rgba(210, 225, 255, 0.72)';
      g.lineWidth = (ent.def > 0 ? 4 : 2.5) * z;
      g.beginPath();
      g.arc(gx, gy, (ent.def > 0 ? 15 : 10) * z, ent.fa - 1.0, ent.fa + 1.0);
      g.stroke();
      g.restore();
    }

    // Enemy health bar directly beneath feet
    if (!isPlayer && ent.k !== 'boss') {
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

  /* Minimal fallback figure if WebP sprites fail to load */
  drawFallbackEntity(ent, cam, isPlayer, g, fd, sc, s, lift){
    const pal = isPlayer ? PAL.player : (PAL[ent.k] || PAL.foot);
    const bob = Math.sin((ent.ph || 0) * 0.5) * 1.2;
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

  /* Enemy telegraph/stagger marker above head */
  drawMark(ent, cam, top){
    const g = this.g;
    if (ent.dead) return;
    if (ent.st === 's') {
      const pulse = 1 + 0.16 * Math.sin(this.time * 0.25);
      g.save();
      g.translate(top[0], top[1] - 24);
      g.scale(pulse, pulse);
      g.fillStyle = '#d4a24a';
      g.beginPath(); g.arc(0, 0, 9, 0, PI2); g.fill();
      g.fillStyle = '#a8231b';
      g.beginPath(); g.arc(0, 0, 4.5, 0, PI2); g.fill();
      g.restore();
    } else if (ent.st === 't' && isPerilous(ent.at)) {
      const c = COL[ent.at] || COL.thr;
      g.save();
      g.fillStyle = `rgb(${c})`;
      g.font = 'bold 24px Georgia';
      g.textAlign = 'center';
      g.shadowColor = 'rgba(0,0,0,0.85)';
      g.shadowBlur = 6;
      g.fillText('危', top[0], top[1] - 18);
      g.restore();
    }
  }

  /* Enemy posture bar above head */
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
      g.globalAlpha = a;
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

  /* ------------------------------------------------------------------ */
  /* Atmosphere, wave banner, minimap, tips, end stats                   */
  /* ------------------------------------------------------------------ */
  drawAtmosphere(world){
    const g = this.g;
    const mist = g.createLinearGradient(0, this.h * 0.52, 0, this.h);
    mist.addColorStop(0, 'rgba(22, 16, 12, 0)');
    mist.addColorStop(1, 'rgba(34, 22, 18, 0.28)');
    g.fillStyle = mist;
    g.fillRect(0, this.h * 0.52, this.w, this.h * 0.48);
    if (!world.leaves) return;
    world.leaves.forEach(l => {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.r);
      g.fillStyle = l.c;
      g.globalAlpha = 0.76;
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
        g.fillStyle = 'rgba(255, 110, 40, 0.45)';
        g.beginPath(); g.arc(cx + h.x * sc, cy + h.y * sc, Math.max(2, h.r * sc), 0, PI2); g.fill();
      });
    }
    world.enemies.forEach(e => {
      if (e.dead && e.reviveT <= 0) return;
      g.fillStyle = e.k === 'boss' ? '#e2a63c' : (e.k === 'revenant' ? '#7fd8cc' : '#d8cfbf');
      g.beginPath();
      g.arc(cx + e.x * sc, cy + e.y * sc, e.k === 'boss' ? 4 : 2.5, 0, PI2);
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
    if (world.t >= 1500) return;
    const g = this.g;
    const tips = [
      'Right click just before the flash lands to deflect.',
      'Crimson line: dodge toward the foe to counter the thrust.',
      'Amber ring: press Shift to hop over the sweep.',
      'Fill their posture bar, then strike to land a deathblow.'
    ];
    const tt = world.t % 375;
    const a = Math.max(0, Math.min(1, tt / 30, (375 - tt) / 30));
    if (a <= 0) return;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = '#d4a24a';
    g.font = 'italic 15px Georgia';
    g.textAlign = 'center';
    g.fillText(tips[(world.t / 375 | 0) % 4], this.w / 2, this.h - 46);
    g.restore();
  }

  drawEndStats(world){
    if (world.state === 'PLAYING' || (world.endT || 0) < 30) return;
    const g = this.g;
    const S = world.S;
    const w = Math.min(540, this.w - 32);
    const x = this.w / 2 - w / 2;
    const y = this.h * 0.08;
    const t = S.t / 60 | 0;
    const ac = S.swings ? Math.round(S.hits / S.swings * 100) : 0;

    g.fillStyle = 'rgba(10,8,6,.76)';
    g.fillRect(x, y, w, 64);
    g.strokeStyle = 'rgba(212,162,74,.55)';
    g.lineWidth = 1;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, 63);

    g.textAlign = 'center';
    g.fillStyle = '#ece5d3';
    g.font = '15px Georgia';
    const mm = n => (n < 10 ? '0' : '') + n;
    g.fillText('Time ' + (t / 60 | 0) + ':' + mm(t % 60) + '   Slain ' + world.kills + '   Deflects ' + S.df + ' (' + S.pf + ' perfect)', this.w / 2, y + 26);
    g.fillText('Deathblows ' + S.db + '   Counters ' + S.cn + '   Dodges ' + S.dg + '   Accuracy ' + ac + '%', this.w / 2, y + 48);
  }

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

    const sx = world.shake > 0.3 ? (Math.random() - 0.5) * world.shake * SET.shake : 0;
    const sy = world.shake > 0.3 ? (Math.random() - 0.5) * world.shake * SET.shake : 0;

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
    const drawables = [];
    if (this.assets.props) {
      this.assets.props.forEach(prop => {
        drawables.push({ y: prop.y, kind: 'prop', prop });
      });
    }
    world.enemies.forEach(e => {
      if (e.dead && e.reviveT <= 0) return;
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
    this.drawBanner(world);
    this.drawMinimap(world);
    this.drawTips(world);
    this.drawEndStats(world);
  }

  /* ------------------------------------------------------------------ */
  /* Menu attractor (idle scene behind the main menu)                    */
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
      sc: 1.2, lift: 0, st: 'i', k: 'boss', hp: 180, mhp: 180, po: 0, moving: false, phase: 1
    };
    const hero = {
      x: -40, y: 80, fa: 0, wa: 0, ph: t * 0.08, animT: t * 0.9,
      sc: 1.0, lift: 0, st: 'i', k: 'player', hp: 100, maxHp: 100, po: 0, moving: false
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

  /* ------------------------------------------------------------------ */
  /* Vignette, low-health tint, hit flash                                */
  /* ------------------------------------------------------------------ */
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
      g.fillStyle = `rgba(255, 248, 232, ${(world.flash / 14) * 0.45})`;
      g.fillRect(0, 0, this.w, this.h);
    }
  }
}
