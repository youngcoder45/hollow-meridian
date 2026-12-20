/**
 * Hollow Meridian — assets.
 *
 * Two kinds of art are prepared here:
 *   1. A hand-painted (procedural, canvas) misty autumn Sengoku arena with
 *      maple trees, stone lanterns, banners and a torii gate.  It is painted
 *      once at load time, with no external files required.
 *   2. Character sprite sheets generated from the art in assets/ (see
 *      tools/prepare_sprites.py).  Sheets are loaded as images and recoloured
 *      variants are baked into offscreen canvases for each enemy archetype.
 *
 * If any sprite image fails to load the game keeps running with the
 * procedural fallback figures in render.js.
 */
import { SPRITE_SHEETS, ANIMATED_ASSETS } from './sprite-manifest.js';

const PI2 = Math.PI * 2;

/* Recolour palettes for enemy archetypes (luminance-tinted). */
const TINTS = {
  steel:   [150, 178, 214],   // Ashen Footman
  crimson: [236, 108, 88],    // Hook-Spear Lancer
  ember:   [255, 140, 66],    // Hollow Reaver
  ghost:   [130, 235, 220]    // Lantern Revenant
};

const TINT_MIX = 0.12; // keep a touch of the original warmth

export class Assets {
  constructor(){
    this.world = null;          // painted arena background canvas
    this.worldW = 3000;
    this.worldH = 2600;
    this.props = [];            // trees, lanterns, banners, torii
    this.lights = [];           // warm lantern light positions
    this.trees = [];            // baked maple tree canvases
    this.raw = {};              // loaded sprite sheet images by name
    this.tinted = {};           // recoloured sheet canvases
    this.animatedRevenant = null;
    this.loaded = false;
    this.spritesReady = false;
    this.tintCfg = TINTS;
  }

  /* ------------------------------------------------------------------ */
  /* Loading                                                             */
  /* ------------------------------------------------------------------ */
  async load(onProgress){
    this.makeWorld();
    this.makeTrees();
    this.makeProps();

    const jobs = [];
    for (const name of Object.keys(SPRITE_SHEETS)) {
      jobs.push(this.loadImage(name, SPRITE_SHEETS[name].url));
    }
    jobs.push(this.loadAnimated());

    let done = 0;
    const tick = () => {
      done++;
      if (onProgress) onProgress(done / jobs.length);
    };
    await Promise.all(jobs.map(p => p.then(tick, tick)));

    this.spritesReady = Object.keys(this.raw).length > 0;
    if (this.spritesReady) this.bakeTints();
    this.loaded = true;
    return this.spritesReady;
  }

  loadImage(name, url){
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { this.raw[name] = img; resolve(img); };
      img.onerror = () => reject(new Error('Failed to load ' + url));
      img.src = url;
    });
  }

  loadAnimated(){
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => { this.animatedRevenant = img; resolve(img); };
      img.onerror = () => reject(new Error('Failed to load animated sprite'));
      img.src = ANIMATED_ASSETS.revenant;
    });
  }

  /* Bake recoloured sheets for legacy shared enemy sheets before play starts. */
  bakeTints(){
    const needed = {
      steel:   ['villain_idle', 'villain_attack'],
      crimson: ['villain_idle', 'villain_attack'],
      ember:   ['villain_idle', 'villain_attack'],
      ghost:   ['revenant_attack']
    };
    for (const tint of Object.keys(needed)) {
      for (const sheet of needed[tint]) {
        const img = this.raw[sheet];
        if (!img) continue;
        this.tinted[sheet + ':' + tint] = this.tintImage(img, TINTS[tint]);
      }
    }
  }

  tintImage(img, rgb){
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const [cr, cg, cb] = rgb;
    try {
      const d = x.getImageData(0, 0, w, h);
      const a = d.data;
      const k = 1.05 / 150;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] === 0) continue;
        const lum = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
        a[i]     = Math.min(255, (lum * cr * k) * (1 - TINT_MIX) + a[i] * TINT_MIX);
        a[i + 1] = Math.min(255, (lum * cg * k) * (1 - TINT_MIX) + a[i + 1] * TINT_MIX);
        a[i + 2] = Math.min(255, (lum * cb * k) * (1 - TINT_MIX) + a[i + 2] * TINT_MIX);
      }
      x.putImageData(d, 0, 0);
    } catch (e) {
      // getImageData can taint on file:// in some browsers — flat overlay.
      x.globalCompositeOperation = 'source-atop';
      x.globalAlpha = 0.38;
      x.fillStyle = `rgb(${cr},${cg},${cb})`;
      x.fillRect(0, 0, w, h);
    }
    return c;
  }

  /* Returns a drawable (Image or canvas) for a sheet + tint. */
  getSheet(name, tint){
    if (tint && tint !== 'gold' && tint !== 'none') {
      const t = this.tinted[name + ':' + tint];
      if (t) return t;
    }
    return this.raw[name] || null;
  }

  /* ------------------------------------------------------------------ */
  /* Seeded random helper                                                */
  /* ------------------------------------------------------------------ */
  srng(seed){
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return (s >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ */
  /* Painted arena (world-space canvas centred on the origin)            */
  /* ------------------------------------------------------------------ */
  makeWorld(){
    const GHW = this.worldW / 2;
    const GHH = this.worldH / 2;
    const c = document.createElement('canvas');
    c.width = this.worldW;
    c.height = this.worldH;
    const x = c.getContext('2d');
    const r = this.srng(7);
    const LC = ['#7d1a14', '#b5321f', '#d9632a', '#e39a35', '#8f2318'];
    const ARENA = 540;

    x.translate(GHW, GHH);

    // Dark forest floor fading toward the edges.
    const base = x.createRadialGradient(0, 0, 200, 0, 0, GHW);
    base.addColorStop(0, '#1b1510');
    base.addColorStop(0.45, '#15100c');
    base.addColorStop(1, '#0d0a08');
    x.fillStyle = base;
    x.fillRect(-GHW, -GHH, GHW * 2, GHH * 2);

    // Mottled soil texture.
    for (let i = 0; i < 6500; i++) {
      x.fillStyle = `rgba(${30 + r() * 34 | 0},${24 + r() * 24 | 0},${15 + r() * 12 | 0},${0.35 + r() * 0.4})`;
      const px = (r() - 0.5) * GHW * 2;
      const py = (r() - 0.5) * GHH * 2;
      x.fillRect(px, py, 2 + r() * 6, 1 + r() * 3);
    }

    // Grass tufts around (and far beyond) the ring.
    for (let i = 0; i < 2400; i++) {
      const a = r() * PI2;
      const d = ARENA + 8 + r() * 900;
      const gx = Math.cos(a) * d;
      const gy = Math.sin(a) * d;
      x.strokeStyle = `rgba(${42 + r() * 45 | 0},${58 + r() * 42 | 0},${32 + r() * 20 | 0},${0.55 + r() * 0.35})`;
      x.lineWidth = 1 + r() * 0.8;
      x.beginPath();
      x.moveTo(gx, gy);
      x.lineTo(gx + (r() - 0.5) * 6, gy - 5 - r() * 10);
      x.stroke();
    }

    // Outer fallen leaves.
    for (let i = 0; i < 1700; i++) {
      const a = r() * PI2;
      const d = ARENA + r() * 1000;
      const lx = Math.cos(a) * d;
      const ly = Math.sin(a) * d;
      x.fillStyle = LC[(r() * LC.length) | 0];
      x.globalAlpha = 0.35 + r() * 0.5;
      x.save();
      x.translate(lx, ly);
      x.rotate(r() * PI2);
      x.beginPath();
      x.ellipse(0, 0, 2.5 + r() * 3.5, 1.2 + r() * 2, 0, 0, PI2);
      x.fill();
      x.restore();
    }
    x.globalAlpha = 1;

    // ---- Arena stone floor ----
    x.save();
    x.beginPath();
    x.arc(0, 0, ARENA, 0, PI2);
    x.clip();

    x.fillStyle = '#2a2621';
    x.fillRect(-ARENA, -ARENA, ARENA * 2, ARENA * 2);

    // Flagstones (staggered grid).
    for (let ty = -ARENA; ty < ARENA; ty += 54) {
      const row = Math.round((ty + ARENA) / 54);
      for (let tx = -ARENA + (row & 1 ? 27 : 0); tx < ARENA; tx += 54) {
        const v = r() * 26 | 0;
        x.fillStyle = `rgb(${54 + v},${49 + v},${44 + v})`;
        x.fillRect(tx + 1.5, ty + 1.5, 51, 51);
        // highlight top edge + shadow bottom edge
        x.fillStyle = 'rgba(255,255,255,.045)';
        x.fillRect(tx + 1.5, ty + 1.5, 51, 3);
        x.fillStyle = 'rgba(0,0,0,.16)';
        x.fillRect(tx + 1.5, ty + 48.5, 51, 4);
      }
    }

    // Moss + damp patches.
    for (let i = 0; i < 90; i++) {
      const mx = (r() - 0.5) * 1040;
      const my = (r() - 0.5) * 1040;
      const rad = 18 + r() * 55;
      const gr = x.createRadialGradient(mx, my, 2, mx, my, rad);
      gr.addColorStop(0, `rgba(64,92,44,${0.28 + r() * 0.2})`);
      gr.addColorStop(1, 'rgba(64,92,44,0)');
      x.fillStyle = gr;
      x.fillRect(mx - rad, my - rad, rad * 2, rad * 2);
    }
    // Cold stone darkening near the rim.
    const rim = x.createRadialGradient(0, 0, ARENA * 0.55, 0, 0, ARENA);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(1, 'rgba(0,0,0,0.42)');
    x.fillStyle = rim;
    x.fillRect(-ARENA, -ARENA, ARENA * 2, ARENA * 2);

    // Cracks.
    x.strokeStyle = 'rgba(10,8,6,.55)';
    x.lineWidth = 1.3;
    for (let i = 0; i < 52; i++) {
      let cx = (r() - 0.5) * 1000;
      let cy = (r() - 0.5) * 1000;
      x.beginPath();
      x.moveTo(cx, cy);
      for (let k = 0; k < 5; k++) {
        cx += (r() - 0.5) * 46;
        cy += (r() - 0.5) * 46;
        x.lineTo(cx, cy);
      }
      x.stroke();
    }

    // Inlaid rings / markings.
    x.strokeStyle = 'rgba(150,40,30,.42)';
    x.lineWidth = 6;
    [110, 250, 400].forEach(R => {
      x.beginPath();
      x.arc(0, 0, R, 0, PI2);
      x.stroke();
    });
    x.lineWidth = 3;
    x.strokeStyle = 'rgba(150,40,30,.3)';
    for (let i = 0; i < 8; i++) {
      x.beginPath();
      x.moveTo(Math.cos(i * Math.PI / 4) * 80, Math.sin(i * Math.PI / 4) * 80);
      x.lineTo(Math.cos(i * Math.PI / 4) * 516, Math.sin(i * Math.PI / 4) * 516);
      x.stroke();
    }
    x.strokeStyle = 'rgba(212,162,74,.32)';
    x.lineWidth = 3;
    [80, 322].forEach(R => {
      x.beginPath();
      x.arc(0, 0, R, 0, PI2);
      x.stroke();
    });
    // Central seal diamond.
    x.save();
    x.translate(0, 0);
    x.rotate(Math.PI / 4);
    x.strokeStyle = 'rgba(168,35,27,.45)';
    x.lineWidth = 3;
    x.strokeRect(-34, -34, 68, 68);
    x.strokeStyle = 'rgba(212,162,74,.35)';
    x.lineWidth = 1.5;
    x.strokeRect(-46, -46, 92, 92);
    x.restore();

    // Old stains.
    x.fillStyle = 'rgba(60,10,8,.22)';
    for (let i = 0; i < 30; i++) {
      x.beginPath();
      x.ellipse((r() - 0.5) * 760, (r() - 0.5) * 760, 6 + r() * 26, 4 + r() * 15, r() * 3, 0, PI2);
      x.fill();
    }

    // Fallen maple leaves on the flagstones (denser near the rim).
    for (let i = 0; i < 1350; i++) {
      const a = r() * PI2;
      let d = Math.sqrt(r()) * ARENA;
      if (r() < 0.6) d = 250 + r() * (ARENA - 250);
      const lx = Math.cos(a) * d;
      const ly = Math.sin(a) * d;
      x.fillStyle = LC[(r() * LC.length) | 0];
      x.globalAlpha = 0.7 + r() * 0.25;
      x.save();
      x.translate(lx, ly);
      x.rotate(r() * PI2);
      x.beginPath();
      x.ellipse(0, 0, 2.8 + r() * 3.4, 1.3 + r() * 1.8, 0, 0, PI2);
      x.fill();
      x.restore();
    }
    x.globalAlpha = 1;
    x.restore();

    // ---- Stone boundary ring ----
    x.strokeStyle = '#5d544a';
    x.lineWidth = 14;
    x.beginPath();
    x.arc(0, 0, 547, 0, PI2);
    x.stroke();
    x.strokeStyle = '#3a332c';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(0, 0, 540, 0, PI2);
    x.stroke();
    x.strokeStyle = '#0c0a08';
    x.lineWidth = 3.5;
    x.beginPath();
    x.arc(0, 0, 555, 0, PI2);
    x.stroke();
    // Stone tick marks around the ring.
    x.strokeStyle = 'rgba(20,16,13,.7)';
    x.lineWidth = 2;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * PI2;
      x.beginPath();
      x.moveTo(Math.cos(a) * 541, Math.sin(a) * 541);
      x.lineTo(Math.cos(a) * 554, Math.sin(a) * 554);
      x.stroke();
    }
    // Highlight arc on the upper-left rim.
    x.strokeStyle = 'rgba(190,165,130,.25)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(0, 0, 549, Math.PI * 0.95, Math.PI * 1.75);
    x.stroke();

    // Stone steps leading to the torii at the top of the arena.
    for (let sy = -678; sy < -ARENA + 2; sy += 36) {
      x.fillStyle = `rgb(${78 + r() * 20 | 0},${72 + r() * 16 | 0},64)`;
      x.fillRect(-40, sy, 80, 33);
      x.fillStyle = 'rgba(255,255,255,.06)';
      x.fillRect(-40, sy, 80, 3);
      x.fillStyle = 'rgba(0,0,0,.25)';
      x.fillRect(-40, sy + 29, 80, 4);
    }

    // A few extra leaves blown onto the rim.
    for (let i = 0; i < 380; i++) {
      const a = r() * PI2;
      const d = ARENA + 2 + r() * 110;
      x.fillStyle = LC[(r() * LC.length) | 0];
      x.save();
      x.translate(Math.cos(a) * d, Math.sin(a) * d);
      x.rotate(r() * PI2);
      x.beginPath();
      x.ellipse(0, 0, 3, 1.5, 0, 0, PI2);
      x.fill();
      x.restore();
    }

    // Soft vignette on the outer painted area.
    const vg = x.createRadialGradient(0, 0, 600, 0, 0, GHW);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    x.fillStyle = vg;
    x.fillRect(-GHW, -GHH, GHW * 2, GHH * 2);

    this.world = c;
  }

  /* ------------------------------------------------------------------ */
  /* Baked maple tree sprites                                            */
  /* ------------------------------------------------------------------ */
  makeTrees(){
    this.trees = [1, 2, 3].map(seed => this.makeTree(seed));
  }

  makeTree(seed){
    const c = document.createElement('canvas');
    c.width = 280; c.height = 330;
    const x = c.getContext('2d');
    const r = this.srng(seed * 13 + 5);
    const PL = ['#7d1a14', '#b5321f', '#d9632a', '#e39a35', '#8f2318'];

    // trunk
    x.fillStyle = '#2a1c14';
    x.beginPath();
    x.moveTo(118, 326);
    x.lineTo(128, 168);
    x.lineTo(148, 166);
    x.lineTo(160, 326);
    x.fill();
    x.strokeStyle = '#2a1c14';
    x.lineCap = 'round';
    x.lineWidth = 9;
    x.beginPath();
    x.moveTo(136, 226);
    x.quadraticCurveTo(104, 190, 78, 150);
    x.moveTo(142, 208);
    x.quadraticCurveTo(182, 172, 204, 138);
    x.moveTo(140, 184);
    x.quadraticCurveTo(150, 140, 148, 112);
    x.stroke();
    // darker bark lines
    x.strokeStyle = 'rgba(0,0,0,.28)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(132, 302); x.lineTo(134, 220);
    x.moveTo(150, 300); x.lineTo(151, 232);
    x.stroke();

    // canopy cluster
    for (let i = 0; i < 64; i++) {
      const a = r() * PI2;
      const d = Math.sqrt(r()) * 96;
      const cx = 142 + Math.cos(a) * d;
      const cy = 112 + Math.sin(a) * d * 0.7;
      const rr = 22 + r() * 26;
      const gr = x.createRadialGradient(cx - rr * 0.3, cy - rr * 0.35, 2, cx, cy, rr);
      gr.addColorStop(0, PL[(r() * PL.length) | 0]);
      gr.addColorStop(1, PL[0]);
      x.fillStyle = gr;
      x.globalAlpha = 0.92;
      x.beginPath();
      x.arc(cx, cy, rr, 0, PI2);
      x.fill();
    }
    x.globalAlpha = 1;
    // a few leaf silhouettes fringing the canopy
    for (let i = 0; i < 70; i++) {
      const a = r() * PI2;
      const d = 96 + r() * 26;
      x.fillStyle = PL[(r() * PL.length) | 0];
      x.save();
      x.translate(142 + Math.cos(a) * d, 112 + Math.sin(a) * d * 0.72);
      x.rotate(r() * PI2);
      x.beginPath();
      x.ellipse(0, 0, 5 + r() * 4, 2.5 + r() * 2, 0, 0, PI2);
      x.fill();
      x.restore();
    }
    return c;
  }

  /* ------------------------------------------------------------------ */
  /* Scene props (world space)                                           */
  /* ------------------------------------------------------------------ */
  makeProps(){
    const r = this.srng(11);
    const props = [];
    const lights = [];

    // Trees frame the back of the arena (upper half of the screen).
    for (let i = 0; i < 19; i++) {
      const a = Math.PI * (1.02 + 0.96 * i / 18) + (r() - 0.5) * 0.12;
      const d = 700 + r() * 120;
      props.push({
        t: 'tree',
        x: Math.cos(a) * d,
        y: Math.sin(a) * d + 40,
        s: 1.45 + r() * 0.5,
        v: i % 3
      });
    }
    // Side trees
    props.push({ t: 'tree', x: 770, y: 90, s: 1.75, v: 0 });
    props.push({ t: 'tree', x: -770, y: 70, s: 1.85, v: 1 });
    props.push({ t: 'tree', x: 610, y: 430, s: 1.3, v: 2 });
    props.push({ t: 'tree', x: -620, y: 450, s: 1.35, v: 0 });

    // Torii gate at the top of the arena.
    props.push({ t: 'o', x: 0, y: -645 });

    // Stone lanterns around the rim.
    const nLan = 8;
    for (let i = 0; i < nLan; i++) {
      const a = (i / nLan) * PI2 + Math.PI / 8;
      const x = Math.cos(a) * 512;
      const y = Math.sin(a) * 512;
      props.push({ t: 'l', x, y, ph: i * 1.7 });
      lights.push({ x, y: y - 58, r: 170, ph: i * 1.7 });
    }

    // Waving war banners behind the arena.
    for (let i = 0; i < 8; i++) {
      if (i === 3) continue; // leave the torii axis clear
      const a = Math.PI * (1.06 + i * 0.125);
      props.push({
        t: 'b',
        x: Math.cos(a) * 610,
        y: Math.sin(a) * 610 + 40,
        s: 1.55,
        ph: i * 0.9
      });
    }

    this.props = props;
    this.lights = lights;
  }
}
