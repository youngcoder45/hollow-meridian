/**
 * Hollow Meridian &mdash; renderer with asset support.
 * Canvas 2D rendering: painted world, ground telegraphs, drawn figures,
 * particles, damage numbers, minimap, tips, end-game stats, screen shake,
 * vignette, and the menu attractor. Includes sprite asset loading for
 * enhanced character visuals.
 */
import { PI2, ATK, COL, PAL, TYPES } from './entities.js';
import { SET } from './settings.js';

export class Renderer {
  constructor(canvas, assets) {
    this.g = canvas.getContext('2d');
    this.assets = assets;
    this.w = canvas.width;
    this.h = canvas.height;
    
    // Asset cache and promises for loading
    this.assetCache = {};
    this.assetPromises = {};
    this.worldParticles = [];
    this.worldTexts = [];
    this.worldDamageNumbers = [];
  }

  resize(w, h, dpr = 1){
    this.w = w;
    this.h = h;
    const canvas = this.g.canvas;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dpr = dpr;
  }

  // Load all character sprite assets
  async loadSpriteAssets() {
    const assetUrls = [
      'assets/hero.idle.png',
      'assets/hero_walk.png',
      'assets/villain_idle.png',
      'assets/villian_attack.png'
    ];
    
    // Load all assets in parallel
    const loadPromises = assetUrls.map(url => this.loadAsset(url));
    try {
      await Promise.all(loadPromises);
      console.log('All sprite assets loaded successfully');
    } catch (error) {
      console.warn('Some sprite assets failed to load, using procedural fallback:', error);
    }
  }

  // Load a single image asset
  async loadAsset(url) {
    if (this.assetCache[url]) return Promise.resolve(this.assetCache[url]);
    if (this.assetPromises[url]) return this.assetPromises[url];
    
    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.assetCache[url] = img;
        console.log(`Loaded sprite: ${url}`);
        resolve(img);
      };
      img.onerror = (e) => {
        console.warn(`Failed to load sprite: ${url}`, e);
        reject(new Error(`Failed to load sprite: ${url}`));
      };
      img.src = `${url}?v=${Date.now()}`; // Cache busting
    });
    this.assetPromises[url] = promise;
    return promise;
  }

  /* world coordinate -> screen coordinate */
  toScreen(x, y, cam){
    return [
      this.w / 2 + (x - cam.x) * cam.z,
      this.h / 2 + (y - cam.y) * cam.z * cam.ky
    ];
  }

  /* ------------------------------------------------------------------ */
  /* Primitive helpers                                                  */
  /* ------------------------------------------------------------------ */
  pg(a, c){
    const g = this.g;
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
    g.closePath();
    g.fill();
  }

  ln(a, b, c, d, col, w){
    const g = this.g;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(c, d);
    g.stroke();
  }

  /* ------------------------------------------------------------------ */
  /* Painted world background                                           */
  /* ------------------------------------------------------------------ */
  drawWorld(){
    const g = this.g;
    if (this.assets.world){
      g.drawImage(this.assets.world, -1200, -1130);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Ground telegraph decal (world-space)                               */
  /* ------------------------------------------------------------------ */
  drawDecal(e){
    const g = this.g;
    const p = e.tm / e.du;
    const c = COL[e.at];
    g.save();
    g.translate(e.x, e.y);
    g.rotate(e.lk);
    g.lineWidth = 3;
    g.strokeStyle = `rgba(${c}, 0.95)`;
    g.fillStyle = `rgba(${c}, ${0.15 + 0.45 * p})`;
    if (e.at === 'thr'){
      g.strokeRect(0, -30, 150, 60);
      g.fillRect(0, -30, 150 * p, 60);
      g.beginPath();
      g.moveTo(150, -30); g.lineTo(180, 0); g.lineTo(150, 30);
      g.stroke();
    } else if (e.at === 'swp'){
      g.beginPath(); g.arc(0, 0, 125, 0, PI2); g.stroke();
      g.beginPath(); g.arc(0, 0, 125 * p, 0, PI2); g.fill();
    } else if (e.at === 'grab'){
      g.beginPath(); g.arc(0, 0, 85, 0, PI2); g.stroke();
      g.beginPath(); g.arc(0, 0, 85 * p, 0, PI2); g.fill();
      g.beginPath(); g.arc(0, 0, 30, 0, PI2); g.stroke();
    } else {
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 88, -1, 1); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 88 * p, -1, 1); g.closePath(); g.fill();
    }
    g.restore();
  }

  /* ------------------------------------------------------------------ */
  /* Enhanced character drawing with asset support                      */
  /* ------------------------------------------------------------------ */
  drawEntity(ent, cam, isPlayer){
    const g = this.g;
    const u = ent.sc || 1;
    const s = this.toScreen(ent.x, ent.y, cam);
    const fd = Math.cos(ent.fa) >= 0 ? 1 : -1;
    const bob = Math.sin(ent.ph * 0.5) * 1.0;
    const headY = -54 + bob;
    const waist = -28 + bob;

    // Background shadow
    g.save();
    g.translate(s[0], s[1]);
    g.scale(u, u);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.beginPath();
    g.ellipse(0, 0, 17, 17 * cam.ky, 0, 0, PI2);
    g.fill();
    g.restore();

    // Draw character sprite if assets are available
    const sprite = this.getCharacterSprite(ent, isPlayer);
    if (sprite) {
      g.save();
      g.translate(s[0], s[1] - (ent.lift || 0) * cam.z);
      g.scale(fd * u * 0.8, u * 0.8); // Scale sprite appropriately
      
      // Calculate sprite position (centered on character)
      const spriteWidth = 64;
      const spriteHeight = 128;
      const spriteX = -spriteWidth / 2;
      const spriteY = -spriteHeight + 16;
      
      g.drawImage(sprite, spriteX, spriteY, spriteWidth, spriteHeight);
      g.restore();
    } else {
      // Fallback to procedural drawing
      this.drawFallbackEntity(ent, cam, isPlayer, g, fd, u);
    }

    // Health bar background (enemies only; player uses HUD)
    if (!isPlayer) {
      const maxHp = ent.mhp || ent.maxHp || 100;
      const healthBarWidth = 54;
      const healthBarHeight = 6;
      const healthBarX = s[0] - healthBarWidth / 2;
      const healthBarY = s[1] + 10;

      g.save();
      g.translate(healthBarX, healthBarY);
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(0, 0, healthBarWidth, healthBarHeight);
      const healthPercentage = Math.max(0, Math.min(1, ent.hp / maxHp));
      g.fillStyle = '#a8231b';
      g.fillRect(0, 0, healthBarWidth * healthPercentage, healthBarHeight);
      g.restore();
    }
    
    return [s[0], s[1] - 66 * u];
  }

  /* Get the appropriate character sprite based on state */
  getCharacterSprite(ent, isPlayer){
    if (isPlayer) {
      // Hero characters
      if (ent.at > 0 || ent.hop > 0 || ent.dd > 0) {
        // Attack, hop, or dodge: use attack animation
        return this.assetCache['assets/hero.idle.png'];
      } else if (ent.ph > 20) {
        // Walking: use walk animation
        return this.assetCache['assets/hero_walk.png'];
      } else {
        // Idle: use idle animation
        return this.assetCache['assets/hero.idle.png'];
      }
    } else {
      // Enemy characters
      if (ent.at > 0) {
        // Telegraphing attack
        return this.assetCache['assets/villian_attack.png'];
      } else {
        // Idle or walking
        return this.assetCache['assets/villain_idle.png'];
      }
    }
  }

  /* Fallback procedural drawing for when images aren't available */
  drawFallbackEntity(ent, cam, isPlayer, g, fd, u){
    const s = this.toScreen(ent.x, ent.y, cam);
    g.save();
    g.translate(s[0], s[1] - (ent.lift || 0) * cam.z);
    if (isPlayer) {
      this.drawFallbackHero(ent, cam, g, fd, u);
    } else {
      this.drawFallbackEnemy(ent, cam, g, fd, u);
    }
    g.restore();
  }

  /* Original fallback hero drawing */
  drawFallbackHero(ent, cam, g, fd, u){
    const bob = Math.sin(ent.ph * 0.5) * 1.0;
    const waist = -28 + bob;
    const headY = -54 + bob;

    g.save();
    g.translate(0, 0);
    g.scale(fd * u, u);

    const pal = PAL.player;

    // legs
    const walk = Math.sin(ent.ph) * 5;
    g.strokeStyle = pal.body;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-5, waist); g.lineTo(-7 - walk, -3);
    g.moveTo(5, waist); g.lineTo(7 + walk, -3);
    g.stroke();

    // torso
    g.fillStyle = pal.body;
    g.beginPath();
    g.moveTo(-10, waist - 4);
    g.lineTo(10, waist - 4);
    g.lineTo(12, -6);
    g.lineTo(-12, -6);
    g.fill();

    // sash / obi
    g.fillStyle = pal.sash;
    g.fillRect(-11, -13, 22, 5);

    // head
    g.fillStyle = pal.head;
    g.beginPath();
    g.arc(1, headY, 6.5, 0, PI2);
    g.fill();
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    g.beginPath();
    g.arc(1.5, headY - 1, 3.4, PI2 * 0.3, PI2 * 1.7);
    g.fill();

    // stagger / aura
    if (ent.st === 's'){
      g.strokeStyle = 'rgba(226, 166, 60, 0.65)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(1, headY - 10, 20, 0, PI2);
      g.stroke();
      g.fillStyle = 'rgba(226, 166, 60, 0.15)';
      g.beginPath();
      g.arc(1, headY - 10, 20, 0, PI2);
      g.fill();
    }
    if (true && ent.stun > 0){
      g.strokeStyle = 'rgba(220, 70, 60, 0.7)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.arc(1, headY - 10, 22, 0, PI2);
      g.stroke();
    }
    // boss lantern aura
    if (false){ // pal.k === 'boss'? Actually we need access to palette key
      const f = 0.5 + 0.35 * Math.sin(performance.now() * 0.015);
      g.strokeStyle = `rgba(168, 35, 27, ${0.35 * f})`;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(-16, headY - 22, 14, 0, PI2);
      g.stroke();
      g.fillStyle = 'rgba(224, 89, 42, 0.25)';
      g.beginPath();
      g.ellipse(-16, headY - 22, 5, 8, 0, 0, PI2);
      g.fill();
      g.fillStyle = 'rgba(255, 210, 122, 0.6)';
      g.beginPath();
      g.ellipse(-16, headY - 22, 2.2, 4, 0, 0, PI2);
      g.fill();
    }

    // arms + weapon
    const wx = fd * Math.cos(ent.wa);
    const wy = Math.sin(ent.wa) * cam.ky - 0.14;
    const hx = 2 + wx * 13;
    const hy = -38 + wy * 11;
    g.strokeStyle = '#1c1a1f';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-4, waist - 6); g.lineTo(hx - 2, hy);
    g.moveTo(4, waist - 6); g.lineTo(hx + 2, hy);
    g.stroke();
    const bl = 42;
    g.strokeStyle = pal.weapon;
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + wx * bl, hy + wy * bl);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(hx, hy, 2.2, 0, PI2);
    g.fill();

    g.restore();
  }

  /* Original fallback enemy drawing */
  drawFallbackEnemy(ent, cam, g, fd, u){
    const pal = PAL[ent.k] || PAL.foot;
    const bob = Math.sin(ent.ph * 0.5) * 1.0;
    const waist = -28 + bob;
    const headY = -54 + bob;

    g.save();
    g.translate(0, 0);
    g.scale(fd * u, u);

    // body
    g.fillStyle = pal.body;
    g.beginPath();
    g.moveTo(-10, waist - 4);
    g.lineTo(10, waist - 4);
    g.lineTo(12, -6);
    g.lineTo(-12, -6);
    g.fill();

    // sash
    g.fillStyle = pal.sash;
    g.fillRect(-11, -13, 22, 5);

    // head
    g.fillStyle = pal.head;
    g.beginPath();
    g.arc(1, headY, 6.5, 0, PI2);
    g.fill();

    // weapon
    const wx = fd * Math.cos(ent.wa || 0);
    const wy = Math.sin(ent.wa || 0) * cam.ky - 0.14;
    const hx = 2 + wx * 13;
    const hy = -38 + wy * 11;
    g.strokeStyle = pal.weapon;
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(hx, hy);
    g.lineTo(hx + wx * 38, hy + wy * 38);
    g.stroke();

    g.restore();
  }

  /* Enemy telegraph/stagger marker above head */
  drawMark(ent, cam, top){
    const g = this.g;
    if (ent.st === 's'){
      g.save();
      g.fillStyle = '#d4a24a';
      g.beginPath();
      g.arc(top[0], top[1] - 26, 7, 0, PI2);
      g.fill();
      g.fillStyle = '#a8231b';
      g.beginPath();
      g.arc(top[0], top[1] - 26, 3.5, 0, PI2);
      g.fill();
      g.restore();
    } else if (ent.st === 't' && ATK[ent.at]?.pe){
      const c = COL[ent.at] || '220,70,60';
      g.save();
      g.fillStyle = `rgb(${c})`;
      g.font = 'bold 20px Georgia';
      g.textAlign = 'center';
      g.fillText('危', top[0], top[1] - 20);
      g.restore();
    }
  }

  /* Enemy posture bar above head */
  drawBars(ent, cam, top){
    const g = this.g;
    if (ent.po <= 0) return;
    const w = 48;
    const x = top[0] - w / 2;
    const y = top[1] - 10;
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillRect(x, y, w, 4);
    g.fillStyle = ent.st === 's' ? '#d4a24a' : '#e8d9a0';
    g.fillRect(x, y, w * Math.min(1, ent.po / 100), 4);
  }

  /* Screen-space mist and falling leaves */
  drawAtmosphere(world){
    const g = this.g;
    const mist = g.createLinearGradient(0, this.h * 0.55, 0, this.h);
    mist.addColorStop(0, 'rgba(20, 15, 12, 0)');
    mist.addColorStop(1, 'rgba(32, 22, 18, 0.28)');
    g.fillStyle = mist;
    g.fillRect(0, this.h * 0.55, this.w, this.h * 0.45);
    if (!world.leaves) return;
    world.leaves.forEach(l => {
      g.save();
      g.translate(l.x, l.y);
      g.rotate(l.r);
      g.fillStyle = l.c;
      g.globalAlpha = 0.72;
      g.beginPath();
      g.ellipse(0, 0, l.s, l.s * 0.5, 0, 0, PI2);
      g.fill();
      g.restore();
    });
  }

  /* ------------------------------------------------------------------ */
  /* Damage numbers (screen-space)                                     */
  /* ------------------------------------------------------------------ */
  drawDamageNumbers(cam){
    const g = this.g;
    if (!SET.dmg || !this.worldDamageNumbers) return;
    this.worldDamageNumbers.forEach(d => {
      const s = this.toScreen(d.x, d.y, cam);
      const a = 1 - d.life / d.maxLife;
      g.save();
      g.globalAlpha = a;
      g.fillStyle = d.h ? '#ff6a5a' : '#f4e9c8';
      g.font = 'bold ' + (d.h ? 20 : 15) + 'px Georgia';
      g.textAlign = 'center';
      g.fillText(Math.round(d.v), s[0], s[1] - 60 * cam.z + d.offset * cam.z);
      g.restore();
    });
  }

  setDamageNumbers(arr){
    this.worldDamageNumbers = arr;
  }

  /* ------------------------------------------------------------------ */
  /* Particles (screen-space)                                           */
  /* ------------------------------------------------------------------ */
  drawParticles(cam){
    const g = this.g;
    this.worldParticles.forEach(p => {
      const s = this.toScreen(p.x, p.y, cam);
      const y = s[1] - p.z * cam.z;
      const a = 1 - p.life / p.maxLife;
      g.save();
      g.globalAlpha = a;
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
        g.arc(s[0], y, p.size * cam.z, 0, PI2);
        g.fill();
      }
      g.restore();
    });
  }

  setParticles(arr){
    this.worldParticles = arr;
  }

  /* ------------------------------------------------------------------ */
  /* Floating combat text (screen-space)                                */
  /* ------------------------------------------------------------------ */
  drawTexts(cam){
    const g = this.g;
    this.worldTexts.forEach(t => {
      const s = this.toScreen(t.x, t.y, cam);
      const a = 1 - t.life / t.maxLife;
      g.save();
      g.globalAlpha = a;
      g.fillStyle = t.color;
      g.font = 'bold 15px Georgia';
      g.textAlign = 'center';
      g.fillText(t.text, s[0], s[1] - t.life * 0.6);
      g.restore();
    });
  }

  setTexts(arr){
    this.worldTexts = arr;
  }

  /* ------------------------------------------------------------------ */
  /* Minimap (screen-space, bottom-right)                               */
  /* ------------------------------------------------------------------ */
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
    g.fillStyle = '#a3281c';
    g.beginPath();
    g.arc(cx + P.x * sc, cy + P.y * sc, 3.2, 0, PI2);
    g.fill();
    world.enemies.forEach(e => {
      if (e.dead) return;
      g.fillStyle = e.k === 'boss' ? '#e2a63c' : '#d8cfbf';
      g.beginPath();
      g.arc(cx + e.x * sc, cy + e.y * sc, e.k === 'boss' ? 3.8 : 2.4, 0, PI2);
      g.fill();
    });
    g.restore();
    g.strokeStyle = '#d4a24a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, R, 0, PI2);
    g.stroke();
  }

  /* ------------------------------------------------------------------ */
  /* Tips system                                                      */
  /* ------------------------------------------------------------------ */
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
  /* End-game stats screen                                             */
  /* ------------------------------------------------------------------ */
  drawEndStats(world){
    const g = this.g;
    const S = world.S;
    if (world.dT < 45) return;
    const w = Math.min(540, this.w - 32);
    const x = this.w / 2 - w / 2;
    const y = this.h * 0.08;
    const t = S.t / 60 | 0;
    const ac = S.swings ? Math.round(S.hits / S.swings * 100) : 0;

    g.fillStyle = 'rgba(10,8,6,.74)';
    g.fillRect(x,y,w,64);
    g.strokeStyle = 'rgba(212,162,74,.55)';
    g.lineWidth = 1;
    g.strokeRect(x+.5,y+.5,w-1,63);

    g.textAlign = 'center';
    g.fillStyle = '#ece5d3';
    g.font = '15px Georgia';
    const mm = (n) => (n<10?'0':'')+n;
    g.fillText('Time '+(t/60|0)+':'+mm(t%60)+'   Slain '+world.kills+'   Deflects '+S.df+' ('+S.pf+' perfect)',this.w/2,y+26);
    g.fillText('Deathblows '+S.db+'   Counters '+S.cn+'   Dodges '+S.dg+'   Accuracy '+ac+'%',this.w/2,y+48);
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

    g.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, this.w, this.h);

    const sh = world.shake > 0.3 ? (Math.random() - 0.5) * world.shake * SET.shake : 0;
    g.save();
    g.translate(this.w / 2 + sh, this.h / 2 + sh);
    g.scale(cam.z, cam.z * cam.ky);
    g.translate(-cam.x, -cam.y);

    this.drawWorld();

    // ground telegraphs (world-space)
    world.enemies.forEach(e => {
      if (e.st === 't') this.drawDecal(e);
    });
    g.restore();

    // painter's algorithm by screen Y (screen-space)
    const drawables = [];
    world.enemies.forEach(e => {
      if (e.dead) return;
      const s = this.toScreen(e.x, e.y, cam);
      drawables.push({ y: s[1], ent: e, player: false });
    });
    const ps = this.toScreen(P.x, P.y, cam);
    drawables.push({ y: ps[1], ent: P, player: true });
    drawables.sort((a, b) => a.y - b.y);

    drawables.forEach(d => {
      const top = this.drawEntity(d.ent, cam, d.player);
      if (!d.player) {
        this.drawMark(d.ent, cam, top);
        this.drawBars(d.ent, cam, top);
      }
    });

    this.drawParticles(cam);
    this.drawDamageNumbers(cam);
    this.drawTexts(cam);

    // screen-space post process
    this.present(world);

    // atmosphere: mist + falling leaves (screen-space)
    if (SET.atm){
      this.drawAtmosphere(world);
    }

    // minimap
    this.drawMinimap(world);

    // tips
    this.drawTips(world);

    // end-game stats
    this.drawEndStats(world);
  }

  /* ------------------------------------------------------------------ */
  /* Menu attractor (idle scene behind the main menu)                   */
  /* ------------------------------------------------------------------ */
  drawAttractor(t, cam){
    const g = this.g;
    g.setTransform(this.dpr || 1, 0, 0, this.dpr || 1, 0, 0);
    g.fillStyle = '#0a0807';
    g.fillRect(0, 0, this.w, this.h);
    const sh = Math.sin(t * 0.0013) * 6;
    g.save();
    g.translate(this.w / 2 + sh, this.h / 2 + sh);
    g.scale(cam.z, cam.z * cam.ky);
    g.translate(-cam.x, -cam.y);
    this.drawWorld();
    g.restore();
    const idle = (x, y, k, fa) => ({ x, y, fa, wa: fa, ph: t * 0.04, sc: k === 'boss' ? 1.3 : 1.0, lift: 0, st: 'i', jx: 0, k, hp: 100, mhp: 100 });
    this.drawEntity(idle(-210, -70, 'foot', Math.PI), cam, false);
    this.drawEntity(idle(0, 60, 'player', Math.sin(t * 0.0007) * 0.5), cam, true);
    this.present({ shake: 0, flash: 0, lowHpTint: 0 });
  }

  /* ------------------------------------------------------------------ */
  /* Vignette, low-health tint, hit flash                               */
  /* ------------------------------------------------------------------ */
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
      g.fillStyle = `rgba(255, 255, 255, ${(world.flash / 14) * 0.5})`;
      g.fillRect(0, 0, this.w, this.h);
    }
  }
}
