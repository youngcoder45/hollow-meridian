/**
 * Hollow Meridian — renderer.
 * Canvas 2D rendering: painted world, world-space telegraphs and hazards,
 * animated compact sprite sheets with procedural fallbacks, particles,
 * combat text, minimap, tips, atmosphere, vignette and the menu attractor.
 */
import { PI2, COL, PAL, TYPES } from './entities.js';
import { SET } from './settings.js';
import { HIT } from './combat.js';
import { SPRITE_SHEETS } from './sprite-manifest.js';

export class Renderer {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.assets = assets;
    this.w = canvas.width || 1280;
    this.h = canvas.height || 720;
    this.dpr = 1;
    this.worldParticles = [];
    this.worldTexts = [];
    this.worldDamageNumbers = [];
  }

  resize(w, h, dpr = 1){
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.round(this.w * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.h * this.dpr));
  }

  baseTransform(){
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /* world coordinate -> screen coordinate */
  toScreen(x, y, cam){
    return [
      this.w / 2 + (x - cam.x) * cam.z,
      this.h / 2 + (y - cam.y) * cam.z * cam.ky
    ];
  }

  /* ------------------------------------------------------------------ */
  /* Painted world background                                           */
  /* ------------------------------------------------------------------ */
  drawWorld(){
    const g = this.g;
    if (this.assets.world){
      const w = this.assets.worldW || this.assets.world.width;
      const h = this.assets.worldH || this.assets.world.height;
      g.drawImage(this.assets.world, -w / 2, -h / 2);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Ground telegraph decal (world-space, matches combat hitboxes)      */
  /* ------------------------------------------------------------------ */
  drawDecal(e){
    const g = this.g;
    const p = Math.min(1, e.tm / e.du);
    const c = COL[e.at] || COL.std;
    g.save();
    g.translate(e.x, e.y);
    g.rotate(e.lk);
    g.lineWidth = 3;
    g.strokeStyle = `rgba(${c}, 0.95)`;
    g.fillStyle = `rgba(${c}, ${0.16 + 0.42 * p})`;

    if (e.at === 'thr'){
      const len = HIT.thr.len;
      const halfW = HIT.thr.width;
      g.strokeRect(0, -halfW, len, halfW * 2);
      g.fillRect(0, -halfW, len * p, halfW * 2);
      g.beginPath();
      g.moveTo(len, -halfW); g.lineTo(len + 28, 0); g.lineTo(len, halfW);
      g.stroke();
    } else if (e.at === 'swp'){
      const r = HIT.swp.r;
      const half = HIT.swp.half;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r, -half, half);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r * p, -half, half);
      g.closePath();
      g.fill();
    } else if (e.at === 'grab'){
      const r = HIT.grab.r;
      g.beginPath(); g.arc(0, 0, r, 0, PI2); g.stroke();
      g.beginPath(); g.arc(0, 0, r * p, 0, PI2); g.fill();
      // Hexagon inset so the tell is readable by shape as well as colour.
      g.beginPath();
      for (let i = 0; i < 6; i++){
        const a = i * Math.PI / 3;
        const px = Math.cos(a) * r * 0.45, py = Math.sin(a) * r * 0.45;
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.stroke();
    } else {
      const r = HIT.std.r;
      const half = HIT.std.half;
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r, -half, half);
      g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, r * p, -half, half);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  /* Boss fire hazards (world-space). */
  drawHazards(world){
    if (!world.hazards || !world.hazards.length) return;
    const g = this.g;
    for (const h of world.hazards){
      const active = h.t > h.warn;
      const lifeFade = active ? Math.max(0, Math.min(1, (h.warn + h.life - h.t) / 45)) : 1;
      const p = Math.min(1, h.t / h.warn);
      g.save();
      g.translate(h.x, h.y);
      if (!active){
        const pulse = 0.5 + 0.35 * Math.sin(h.t * 0.22);
        g.strokeStyle = `rgba(255, 160, 60, ${0.55 + pulse * 0.35})`;
        g.lineWidth = 4;
        g.setLineDash([12, 8]);
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.stroke();
        g.setLineDash([]);
        g.fillStyle = `rgba(255, 120, 40, ${0.10 + 0.20 * p})`;
        g.beginPath(); g.arc(0, 0, h.r * p, 0, PI2); g.fill();
      } else {
        const fill = g.createRadialGradient(0, 0, 4, 0, 0, h.r);
        fill.addColorStop(0, `rgba(255, 230, 140, ${0.65 * lifeFade})`);
        fill.addColorStop(0.45, `rgba(255, 120, 40, ${0.48 * lifeFade})`);
        fill.addColorStop(1, `rgba(160, 34, 18, ${0.22 * lifeFade})`);
        g.fillStyle = fill;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.fill();
        g.strokeStyle = `rgba(255, 190, 100, ${0.8 * lifeFade})`;
        g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, h.r, 0, PI2); g.stroke();
        for (let i = 0; i < 7; i++){
          const a = i * 0.9 + h.t * 0.04;
          const d = h.r * (0.35 + 0.45 * Math.abs(Math.sin(h.t * 0.07 + i)));
          const fx = Math.cos(a) * d, fy = Math.sin(a) * d * 0.7;
          const flick = 8 + 10 * Math.abs(Math.sin(h.t * 0.16 + i * 1.7));
          g.fillStyle = `rgba(255, ${150 + i * 12}, 60, ${0.55 * lifeFade})`;
          g.beginPath(); g.ellipse(fx, fy - flick * 0.4, 5, flick, 0, 0, PI2); g.fill();
        }
      }
      g.restore();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Character sprite selection                                         */
  /* ------------------------------------------------------------------ */
  getSpriteInfo(ent, isPlayer){
    const animT = ent.animT || 0;
    if (isPlayer){
      let name = 'hero_idle';
      let frame = Math.floor(animT / 9) % 8;
      if (ent.dd > 0){
        name = 'hero_walk';
        frame = Math.floor(animT / 2) % 8;
      } else if (ent.at > 0){
        name = 'hero_walk';
        const prog = 1 - ent.at / (ent.atMax || 16);
        frame = Math.min(7, Math.floor(prog * 8));
      } else if (ent.moving){
        name = 'hero_walk';
        frame = Math.floor(animT / 5) % 8;
      }
      const def = SPRITE_SHEETS[name];
      return def ? { name, tint: null, frame, def } : null;
    }

    const type = TYPES[ent.k] || {};
    if (ent.k === 'revenant'){
      const name = 'revenant_attack';
      const def = SPRITE_SHEETS[name];
      if (!def) return null;
      let frame;
      if (ent.st === 't') frame = Math.min(def.frames - 1, Math.floor((ent.tm / ent.du) * def.frames));
      else if (ent.dead) frame = 0;
      else frame = Math.floor(animT / 12) % 2;
      return { name, tint: 'ghost', frame, def };
    }

    if (ent.st === 't' || ent.st === 'r'){
      const name = 'villain_attack';
      const def = SPRITE_SHEETS[name];
      if (!def) return null;
      let frame;
      if (ent.st === 't') frame = Math.min(def.frames - 1, Math.floor((ent.tm / ent.du) * def.frames));
      else frame = Math.min(def.frames - 1, 7 + Math.min(2, Math.floor(ent.tm / 10)));
      return { name, tint: type.tint || null, frame, def };
    }

    const name = 'villain_idle';
    const def = SPRITE_SHEETS[name];
    if (!def) return null;
    const frame = ent.moving
      ? Math.floor(animT / 5) % def.frames
      : Math.floor(animT / 10) % def.frames;
    return { name, tint: type.tint || null, frame, def };
  }

  /* ------------------------------------------------------------------ */
  /* Entity drawing                                                     */
  /* ------------------------------------------------------------------ */
  drawEntity(ent, cam, isPlayer, showBars = true){
    const g = this.g;
    const u = ent.sc || 1;
    const [sx, sy] = this.toScreen(ent.x, ent.y, cam);
    const lift = (ent.lift || 0) * cam.z * cam.ky;
    const groundY = sy - lift;
    const fd = Math.cos(ent.fa || 0) >= 0 ? 1 : -1;

    // Ground shadow (smaller and lighter while hopping).
    const liftK = 1 - Math.min(0.55, lift / 150);
    g.save();
    g.translate(sx, sy);
    g.scale(cam.z * u * liftK, cam.z * u * liftK * cam.ky);
    g.fillStyle = `rgba(0,0,0,${0.42 * liftK})`;
    g.beginPath();
    g.ellipse(0, 0, 22, 10, 0, 0, PI2);
    g.fill();
    g.restore();

    const info = this.getSpriteInfo(ent, isPlayer);
    const sprite = info ? this.assets.getSheet(info.name, info.tint) : null;
    let topY = groundY - 96 * cam.z * u;

    if (sprite && info.def){
      const def = info.def;
      const frame = ((info.frame % def.frames) + def.frames) % def.frames;
      const drawH = (isPlayer ? 100 : 96) * cam.z * u;
      const drawW = drawH * (def.fw / def.fh);
      const flash = isPlayer ? (ent.flash > 0 || ent.def > 0) : (ent.flash > 0);

      g.save();
      g.translate(sx, groundY - 2 * cam.z);
      if (ent.dead && ent.reviveT > 0){
        g.globalAlpha = 0.30 + 0.35 * Math.abs(Math.sin(ent.reviveT * 0.22));
      } else if (ent.dead){
        const k = Math.max(0, ent.deathT || 0) / 26;
        g.globalAlpha = k * 0.85;
        g.translate(0, (1 - k) * 18 * cam.z);
        g.rotate((1 - k) * fd * 1.15);
      } else if (!isPlayer && ent.st === 's'){
        g.rotate(fd * 0.055 * Math.sin((ent.animT || 0) * 0.55));
      }
      g.scale(fd, 1);
      if (def.pixel) g.imageSmoothingEnabled = false;
      if (flash) g.filter = 'brightness(1.85) saturate(1.25)';
      g.drawImage(
        sprite,
        frame * def.fw, 0, def.fw, def.fh,
        -drawW / 2, -drawH, drawW, drawH
      );
      g.restore();
      topY = groundY - drawH - 6 * cam.z;

      // Colour-blind safe perilous mark uses shape + colour above the head.
      if (!isPlayer && ent.k === 'boss' && ent.phase === 2){
        const pulse = 0.5 + 0.5 * Math.sin((ent.animT || 0) * 0.14);
        g.save();
        g.strokeStyle = `rgba(255, 130, 50, ${0.25 + pulse * 0.4})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(sx, groundY, 30 * cam.z * u, 13 * cam.z * u, 0, 0, PI2);
        g.stroke();
        g.restore();
      }
    } else {
      // Procedural fallback figures. One transform only, around ground point.
      g.save();
      g.translate(sx, groundY - 2 * cam.z);
      if (ent.dead){
        const k = Math.max(0, ent.deathT || 0) / 26;
        g.globalAlpha = k;
        g.rotate((1 - k) * fd * 1.1);
      }
      g.scale(fd * cam.z * u, cam.z * u);
      if (isPlayer) this.drawFallbackHero(ent, g);
      else this.drawFallbackEnemy(ent, g);
      g.restore();
      topY = groundY - 76 * cam.z * u;
    }

    // Shared action overlays in screen space.
    if (isPlayer){
      const cy = groundY - 48 * cam.z * u;
      if ((ent.gd || ent.def > 0) && !ent.shock){
        g.save();
        g.strokeStyle = ent.def > 0 ? 'rgba(215,238,255,0.95)' : 'rgba(170,205,235,0.65)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(sx, cy, 34 * cam.z * u, Math.PI * 0.72, Math.PI * 2.28);
        g.stroke();
        g.restore();
      }
      if (ent.at > 0 && !ent.shock){
        const progress = 1 - ent.at / (ent.atMax || 16);
        g.save();
        g.translate(sx, cy);
        g.scale(1, cam.ky);
        g.strokeStyle = `rgba(255, 244, 214, ${0.25 + progress * 0.65})`;
        g.lineWidth = 4 * cam.z;
        g.beginPath();
        g.arc(0, 0, 62 * cam.z * u, (ent.wa || 0) - 1.15, (ent.wa || 0) + 0.45);
        g.stroke();
        g.restore();
      }
      if (ent.shockFx > 0){
        const p = 1 - ent.shockFx / 26;
        g.save();
        g.strokeStyle = `rgba(255, 210, 120, ${1 - p})`;
        g.lineWidth = 5 * cam.z;
        g.beginPath();
        g.ellipse(sx, groundY, (20 + p * 190) * cam.z, (10 + p * 95) * cam.z * cam.ky, 0, 0, PI2);
        g.stroke();
        g.restore();
      }
      if (ent.revFx > 0){
        const p = 1 - ent.revFx / 70;
        g.save();
        g.strokeStyle = `rgba(255, 200, 120, ${1 - p})`;
        g.lineWidth = 4;
        g.beginPath();
        g.ellipse(sx, groundY, (20 + p * 130) * cam.z, (10 + p * 65) * cam.z * cam.ky, 0, 0, PI2);
        g.stroke();
        g.restore();
      }
    } else if (!ent.dead && ent.st === 's'){
      g.save();
      g.strokeStyle = 'rgba(255, 210, 120, 0.75)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(sx, groundY, 27 * cam.z * u, 12 * cam.z * u, 0, 0, PI2);
      g.stroke();
      g.restore();
    }

    if (ent.dead && ent.reviveT > 0){
      g.save();
      g.strokeStyle = 'rgba(143, 242, 230, 0.8)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.ellipse(sx, groundY, 24 * cam.z * u, 11 * cam.z * u, 0, 0, PI2);
      g.stroke();
      g.restore();
    }

    return [sx, topY];
  }

  /* Complete procedural hero fallback (local units, feet at 0,0). */
  drawFallbackHero(ent, g){
    const pal = PAL.player;
    const walk = ent.moving || ent.dd > 0 ? Math.sin((ent.ph || 0) * 1.4) * 6 : 0;
    // legs
    g.strokeStyle = pal.legs;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-5, -30); g.lineTo(-8 - walk, -2);
    g.moveTo(5, -30); g.lineTo(8 + walk, -2);
    g.stroke();
    // coat
    g.fillStyle = pal.coat;
    g.beginPath();
    g.moveTo(-12, -56); g.lineTo(11, -56); g.lineTo(14, -24); g.lineTo(-14, -24);
    g.closePath(); g.fill();
    // inner body
    g.fillStyle = pal.body;
    g.beginPath();
    g.moveTo(-8, -55); g.lineTo(7, -55); g.lineTo(8, -29); g.lineTo(-8, -29);
    g.closePath(); g.fill();
    // sash
    g.fillStyle = pal.sash;
    g.fillRect(-12, -37, 24, 5);
    // head and top-knot
    g.fillStyle = pal.head;
    g.beginPath(); g.arc(1, -65, 7.5, 0, PI2); g.fill();
    g.fillStyle = '#1c1a1f';
    g.beginPath(); g.arc(-3, -72, 4, 0, PI2); g.fill();
    // scarf
    g.strokeStyle = '#b5552a';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(-10, -58); g.quadraticCurveTo(-20, -54 + walk * 0.4, -26, -60); g.stroke();
    // arms + weapon, aimed with ent.wa
    const wa = ent.wa || 0;
    const wx = Math.cos(wa), wy = Math.sin(wa) * 0.72 - 0.18;
    const hx = 2 + wx * 16, hy = -43 + wy * 12;
    g.strokeStyle = '#1c1a1f';
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(-7, -50); g.lineTo(hx, hy); g.moveTo(8, -50); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = pal.weapon;
    g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + wx * 38, hy + wy * 38); g.stroke();
    // stagger / stun rings
    if (ent.stun > 0){
      g.strokeStyle = 'rgba(220, 70, 60, 0.8)';
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(1, -72, 17, 0, PI2); g.stroke();
    }
  }

  /* Complete procedural enemy fallback. */
  drawFallbackEnemy(ent, g){
    const pal = PAL[ent.k] || PAL.foot;
    const walk = ent.moving ? Math.sin((ent.animT || 0) * 0.35) * 5 : 0;
    const lunge = ent.st === 't' ? Math.min(1, ent.tm / ent.du) : 0;
    const size = ent.k === 'boss' ? 1.12 : 1;

    g.save();
    g.scale(size, size);
    // legs
    g.strokeStyle = pal.legs;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-5, -28); g.lineTo(-8 - walk, -2);
    g.moveTo(5, -28); g.lineTo(8 + walk, -2);
    g.stroke();
    // coat / torso
    g.fillStyle = pal.coat;
    g.beginPath();
    g.moveTo(-12, -56); g.lineTo(11, -56); g.lineTo(14, -24); g.lineTo(-14, -24);
    g.closePath(); g.fill();
    g.fillStyle = pal.body;
    g.beginPath();
    g.moveTo(-8, -54); g.lineTo(8, -54); g.lineTo(9, -29); g.lineTo(-9, -29);
    g.closePath(); g.fill();
    // shoulder guards
    g.fillStyle = pal.legs;
    g.beginPath(); g.ellipse(-11, -51, 6, 8, -0.4, 0, PI2); g.fill();
    g.beginPath(); g.ellipse(11, -51, 6, 8, 0.4, 0, PI2); g.fill();
    // sash
    g.fillStyle = pal.sash;
    g.fillRect(-12, -37, 24, 5);
    // head / helmet
    g.fillStyle = pal.head;
    g.beginPath(); g.arc(1, -64, 7.5, 0, PI2); g.fill();
    if (ent.k === 'boss' || ent.k === 'foot' || ent.k === 'lance'){
      g.fillStyle = pal.legs;
      g.beginPath();
      g.moveTo(-8, -69); g.lineTo(1, -79); g.lineTo(10, -69); g.lineTo(9, -65); g.lineTo(-7, -65);
      g.closePath(); g.fill();
    }
    // weapon arm
    const thrust = ent.at === 'thr' ? 1 : 0;
    const reach = 24 + lunge * 20 + thrust * 14;
    const hx = 9 + reach * 0.35, hy = -42 - lunge * 8;
    g.strokeStyle = pal.legs;
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(7, -49); g.lineTo(hx, hy); g.stroke();
    g.strokeStyle = pal.weapon;
    g.lineWidth = 3.2;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + reach * 0.8, hy - lunge * 8); g.stroke();
    // boss lantern glow
    if (ent.k === 'boss'){
      g.fillStyle = 'rgba(255, 175, 80, 0.75)';
      g.beginPath(); g.ellipse(-17, -50, 5, 8, 0, 0, PI2); g.fill();
      g.fillStyle = 'rgba(255, 230, 150, 0.9)';
      g.beginPath(); g.ellipse(-17, -50, 2.2, 4, 0, 0, PI2); g.fill();
    }
    // stagger aura
    if (ent.st === 's'){
      g.strokeStyle = 'rgba(255, 210, 120, 0.8)';
      g.lineWidth = 2.3;
      g.beginPath(); g.arc(1, -38, 26, 0, PI2); g.stroke();
    }
    g.restore();
  }

  /* Perilous mark above the head: shape + colour, not colour alone. */
  drawMark(e, cam, top){
    if (e.dead || e.st !== 't') return;
    const g = this.g;
    const [x, y] = top;
    const c = COL[e.at] || COL.std;
    const p = Math.min(1, e.tm / e.du);
    const perilous = e.at === 'thr' || e.at === 'swp' || e.at === 'grab';
    g.save();
    g.translate(x, y - 15);
    if (perilous){
      const r = 13;
      g.strokeStyle = `rgba(${c}, 0.95)`;
      g.fillStyle = `rgba(${c}, 0.20 + 0.25 * p)`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0);
      g.closePath(); g.fill(); g.stroke();
      // Contracting ring closes at impact.
      g.beginPath();
      g.arc(0, 0, r + (1 - p) * 10, 0, PI2);
      g.stroke();
      g.fillStyle = '#fff6df';
      g.font = 'bold 15px Georgia';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(e.at === 'thr' ? '刺' : e.at === 'swp' ? '掃' : '掴', 0, 1);
    } else {
      g.strokeStyle = `rgba(${c}, 0.9)`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 9, -1, 1);
      g.stroke();
    }
    g.restore();
  }

  /* Enemy health and posture bars. */
  drawBars(e, cam, top){
    if (e.dead || e.k === 'boss') return;
    const g = this.g;
    const [x, y] = top;
    const w = 54 * (e.sc || 1) * Math.min(1.25, cam.z);
    const h = 5;
    const bx = x - w / 2;
    const by = y - 13;
    g.save();
    g.fillStyle = 'rgba(0,0,0,0.62)';
    g.fillRect(bx - 1, by - 1, w + 2, h + 2);
    g.fillStyle = '#b83428';
    g.fillRect(bx, by, w * Math.max(0, Math.min(1, e.hp / e.mhp)), h);
    g.fillStyle = 'rgba(0,0,0,0.62)';
    g.fillRect(bx - 1, by + h + 3, w + 2, 4);
    g.fillStyle = '#f1dea0';
    g.fillRect(bx, by + h + 4, w * Math.max(0, Math.min(1, e.po / 100)), 2);
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Screen-space effects                                               */
  /* ------------------------------------------------------------------ */
  drawDamageNumbers(cam){
    const g = this.g;
    if (!SET.dmg || !this.worldDamageNumbers) return;
    this.worldDamageNumbers.forEach(d => {
      const s = this.toScreen(d.x, d.y, cam);
      const a = 1 - d.life / d.maxLife;
      g.save();
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = d.h ? '#ff6a5a' : '#f4e9c8';
      g.font = 'bold ' + (d.h ? 20 : 15) + 'px Georgia';
      g.textAlign = 'center';
      g.fillText(Math.round(d.v), s[0], s[1] - 60 * cam.z + d.offset * cam.z);
      g.restore();
    });
  }

  setDamageNumbers(arr){ this.worldDamageNumbers = arr || []; }

  drawParticles(cam){
    const g = this.g;
    (this.worldParticles || []).forEach(p => {
      const s = this.toScreen(p.x, p.y, cam);
      const y = s[1] - p.z * cam.z;
      const a = 1 - p.life / p.maxLife;
      g.save();
      g.globalAlpha = Math.max(0, a);
      if (p.kind === 'spark'){
        g.strokeStyle = p.color;
        g.lineWidth = 2 * cam.z;
        g.beginPath();
        g.moveTo(s[0], y);
        g.lineTo(
          s[0] - p.vx * 2.4 * cam.z,
          y - (p.vy * cam.ky - p.vz) * 2.4 * cam.z
        );
        g.stroke();
      } else {
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(s[0], y, Math.max(0.5, p.size * cam.z), 0, PI2);
        g.fill();
      }
      g.restore();
    });
  }

  setParticles(arr){ this.worldParticles = arr || []; }

  drawTexts(cam){
    const g = this.g;
    (this.worldTexts || []).forEach(t => {
      const s = this.toScreen(t.x, t.y, cam);
      const a = 1 - t.life / t.maxLife;
      g.save();
      g.globalAlpha = Math.max(0, a);
      g.fillStyle = t.color;
      g.font = 'bold 15px Georgia';
      g.textAlign = 'center';
      g.fillText(t.text, s[0], s[1] - t.life * 0.6);
      g.restore();
    });
  }

  setTexts(arr){ this.worldTexts = arr || []; }

  /* Minimap with player, enemy markers and camera frame. */
  drawMinimap(world){
    const g = this.g;
    const P = world.player;
    const cam = world.camera;
    const R = Math.min(72, this.w * 0.14);
    const cx = this.w - R - 16;
    const cy = this.h - R - 16;
    const sc = R / 560;

    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, PI2);
    g.clip();
    const mg = g.createRadialGradient(cx, cy, 2, cx, cy, R);
    mg.addColorStop(0, '#2a241d');
    mg.addColorStop(1, '#14100c');
    g.fillStyle = mg;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.strokeStyle = 'rgba(150, 40, 30, 0.5)';
    g.lineWidth = 1;
    [110, 250, 400].forEach(q => {
      g.beginPath();
      g.arc(cx, cy, q * sc, 0, PI2);
      g.stroke();
    });

    // Camera frame (approximate viewport footprint).
    const vw = (this.w / cam.z) * sc;
    const vh = (this.h / (cam.z * cam.ky)) * sc;
    g.strokeStyle = 'rgba(236, 229, 211, 0.55)';
    g.lineWidth = 1;
    g.strokeRect(cx + (cam.x - world.w / (2 * cam.z)) * sc, cy + (cam.y - world.h / (2 * cam.z * cam.ky)) * sc, vw, vh);

    world.enemies.forEach(e => {
      if (e.dead && !(e.reviveT > 0)) return;
      g.fillStyle = e.k === 'boss' ? '#ffd27a' : e.k === 'revenant' ? '#8ff2e6' : '#e07058';
      g.beginPath();
      g.arc(cx + e.x * sc, cy + e.y * sc, e.k === 'boss' ? 4.2 : 3, 0, PI2);
      g.fill();
    });

    g.fillStyle = '#f4e9c8';
    g.beginPath();
    g.arc(cx + P.x * sc, cy + P.y * sc, 3.4, 0, PI2);
    g.fill();
    g.restore();

    g.strokeStyle = '#d4a24a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, R, 0, PI2);
    g.stroke();
  }

  drawTips(world){
    const g = this.g;
    if (world.t >= 1500) return;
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
    g.fillText(tips[(world.t / 375 | 0) % 4], this.w / 2, this.h - 128);
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Main in-game render                                                */
  /* ------------------------------------------------------------------ */
  draw(world, input){
    const g = this.g;
    const P = world.player;
    const cam = world.camera;

    this.setParticles(world.particles);
    this.setTexts(world.texts);
    this.setDamageNumbers(world.damageNumbers);

    this.baseTransform();
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, this.w, this.h);

    const sh = world.shake > 0.3 ? (Math.random() - 0.5) * world.shake * SET.shake : 0;

    // Camera/world layer.
    g.save();
    g.translate(sh, sh);
    g.save();
    g.translate(this.w / 2, this.h / 2);
    g.scale(cam.z, cam.z * cam.ky);
    g.translate(-cam.x, -cam.y);
    this.drawWorld();
    world.enemies.forEach(e => {
      if (e.st === 't' && !e.dead) this.drawDecal(e);
    });
    this.drawHazards(world);
    g.restore();

    // Screen-space gameplay layer (entities, particles, text).
    const drawables = [];
    world.enemies.forEach(e => {
      if (!e.dead || (e.deathT > 0 || e.reviveT > 0)){
        const s = this.toScreen(e.x, e.y, cam);
        drawables.push({ y: s[1], ent: e, player: false });
      }
    });
    const ps = this.toScreen(P.x, P.y, cam);
    drawables.push({ y: ps[1], ent: P, player: true });
    drawables.sort((a, b) => a.y - b.y);

    drawables.forEach(d => {
      const top = this.drawEntity(d.ent, cam, d.player);
      if (!d.player && !d.ent.dead){
        this.drawMark(d.ent, cam, top);
        this.drawBars(d.ent, cam, top);
      }
    });

    this.drawParticles(cam);
    this.drawDamageNumbers(cam);
    this.drawTexts(cam);
    g.restore();

    // Screen-space post process and HUD overlays.
    this.present(world);
    if (SET.atm) this.drawAtmosphere(world);
    this.drawMinimap(world);
    this.drawTips(world);
  }

  /* ------------------------------------------------------------------ */
  /* Menu attractor (idle scene behind the main menu)                   */
  /* ------------------------------------------------------------------ */
  drawAttractor(t, cam){
    const g = this.g;
    this.baseTransform();
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, this.w, this.h);
    const sh = Math.sin(t * 0.0013) * 6;
    g.save();
    g.translate(this.w / 2 + sh, this.h / 2 + sh);
    g.scale(cam.z, cam.z * cam.ky);
    g.translate(-cam.x, -cam.y);
    this.drawWorld();
    g.restore();

    const fx = -150, fy = -25;
    const px = 0, py = 80;
    const footAng = Math.atan2(py - fy, px - fx);
    const heroAng = Math.atan2(fy - py, fx - px);
    const idleEnemy = {
      x: fx, y: fy, fa: footAng, wa: footAng, ph: t * 0.04, animT: t,
      sc: 1.05, lift: 0, st: 'i', jx: 0, k: 'foot', hp: 1, mhp: 1,
      moving: false, flash: 0, at: ''
    };
    const idleHero = {
      x: px, y: py, fa: heroAng, wa: heroAng, ph: t * 0.04, animT: t,
      sc: 1.05, lift: 0, st: 'i', jx: 0, hp: 1, maxHp: 1, mhp: 1,
      moving: false, flash: 0, at: 0, dd: 0, gd: 0, def: 0
    };
    this.drawEntity(idleEnemy, cam, false, false);
    this.drawEntity(idleHero, cam, true, false);
    this.present({ shake: 0, flash: 0, lowHpTint: 0 });
  }

  /* Falling leaves and drifting mist. */
  drawAtmosphere(world){
    const g = this.g;
    const t = world.t || 0;
    g.save();
    // Soft mist bands.
    for (let i = 0; i < 4; i++){
      const y = this.h * (0.48 + i * 0.12) + Math.sin(t * 0.006 + i) * 12;
      const grad = g.createLinearGradient(0, y - 46, 0, y + 46);
      grad.addColorStop(0, 'rgba(210, 200, 185, 0)');
      grad.addColorStop(0.5, `rgba(210, 200, 185, ${0.035 + i * 0.012})`);
      grad.addColorStop(1, 'rgba(210, 200, 185, 0)');
      g.fillStyle = grad;
      g.fillRect(0, y - 46, this.w, 92);
    }
    // Falling maple leaves.
    (world.leaves || []).forEach(l => {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.r);
      g.globalAlpha = 0.78;
      g.fillStyle = l.c;
      g.beginPath();
      g.ellipse(0, 0, l.s, l.s * 0.48, 0, 0, PI2);
      g.fill();
      g.restore();
    });
    g.restore();
  }

  /* Vignette, low-health tint, hit flash. */
  present(world){
    const g = this.g;
    const vg = g.createRadialGradient(
      this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.35,
      this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.9
    );
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    g.fillStyle = vg;
    g.fillRect(0, 0, this.w, this.h);
    if (world.lowHpTint > 0){
      g.fillStyle = `rgba(168, 35, 27, ${0.07 + 0.06 * world.lowHpTint})`;
      g.fillRect(0, 0, this.w, this.h);
    }
    if (world.flash > 0){
      g.fillStyle = `rgba(255, 255, 255, ${Math.min(0.5, (world.flash / 14) * 0.5)})`;
      g.fillRect(0, 0, this.w, this.h);
    }
  }
}
