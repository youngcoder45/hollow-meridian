/**
 * Hollow Meridian &mdash; enhanced assets.
 * Includes both procedurally painted backgrounds AND character sprite images
 * for much richer visuals.
 */
const PI2 = Math.PI * 2;

export class Assets {
  constructor(){
    this.world = null;   // painted arena background
    this.images = {};
    this.imagePromises = {};
    this.loaded = false;
  }

  srng(seed){
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return (s >>> 0) / 4294967296;
    };
  }

  // Load actual sprite images
  loadSprites(){
    const spriteUrls = {
      heroIdle: 'assets/hero.idle.png',
      heroWalk: 'assets/hero_walk.png',
      villainIdle: 'assets/villain_idle.png',
      villainAttack: 'assets/villian_attack.png'
    };
    
    const promises = [];
    for (const key in spriteUrls) {
      promises.push(this.loadImage(spriteUrls[key]).then(img => {
        this.images[key] = img;
      }));
    }
    
    return Promise.all(promises).then(() => {
      this.loaded = true;
      console.log('All sprite assets loaded successfully');
    });
  }

  // Generic image loader
  loadImage(url) {
    if (this.images[url]) return Promise.resolve(this.images[url]);
    if (this.imagePromises[url]) return this.imagePromises[url];
    
    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.images[url] = img;
        console.log(`Loaded sprite: ${url}`);
        resolve(img);
      };
      img.onerror = (e) => {
        console.warn(`Failed to load sprite: ${url}`, e);
        reject(new Error(`Failed to load sprite: ${url}`));
      };
      img.src = `${url}?v=${Date.now()}`; // Cache busting
    });
    this.imagePromises[url] = promise;
    return promise;
  }

  // Keep the original world generation
  makeWorld(){
    const c = document.createElement('canvas');
    c.width = 2400;
    c.height = 1600;
    const x = c.getContext('2d');
    const r = this.srng(11);
    this.makeSky(x, r);
    this.makeMountains(x, r);
    this.makeTorii(x);
    this.makeGround(x);
    this.makeTrees(x, r);
    this.makeLanterns(x, r);
    this.makeArenaBoundary(x);
    this.makeParticles(x, r);
    this.world = c;
  }
  
  makeSky(c, r) {
    const sky = c.createLinearGradient(0, 0, 0, 1600);
    sky.addColorStop(0, '#090706');
    sky.addColorStop(0.5, '#1b130f');
    sky.addColorStop(0.85, '#422e24');
    sky.addColorStop(1, '#7a503c');
    c.fillStyle = sky;
    c.fillRect(0, 0, 2400, 1600);
  }
  
  makeMountains(c, r) {
    c.fillStyle = '#0e0b09';
    c.beginPath();
    c.moveTo(0, 720);
    for (let i = 1; i <= 24; i++) {
      const mx = (i / 24) * 2400;
      const my = 720 - 115 * Math.sin(i * 1.6) - 55 * r() * Math.sin(i * 1.1);
      c.lineTo(mx, my);
    }
    c.lineTo(2400, 720);
    c.fill();
  }
  
  makeTorii(c) {
    // Torii gate at the back center
    c.fillStyle = '#8b1a14';
    c.fillRect(1200 - 27, 860, 54, 150);
    c.fillRect(1200 - 27, 870, 54, 110);
    c.fillRect(1200 - 64, 880, 100, 12);
    c.fillRect(1200 - 58, 892, 88, 10);
    c.fillStyle = '#5a100e';
    c.fillRect(1200 - 54, 880, 16, 12);
  }
  
  makeGround(c) {
    c.fillStyle = '#130f0c';
    c.fillRect(0, 920, 2400, 680);
  }
  
  makeTrees(c, r) {
    const arenaR = 560;
    const cx = 1200, cy = 1130;
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * PI2 + (r() - 0.5) * 0.5;
      const d = arenaR + 80 + r() * 150;
      const tx = cx + Math.cos(a) * d;
      const ty = cy + Math.sin(a) * d * 0.72;
      this.drawTree(c, tx, ty, 0.8 + r() * 0.5, r);
    }
  }
  
  drawTree(c, tx, ty, scale, r) {
    c.save();
    c.translate(tx, ty);
    c.rotate((r() - 0.5) * 0.3);
    // trunk
    c.fillStyle = '#261c14';
    c.beginPath();
    c.moveTo(-10 * scale, 0);
    c.lineTo(-4 * scale, -135 * scale);
    c.lineTo(4 * scale, -135 * scale);
    c.lineTo(10 * scale, 0);
    c.fill();
    // foliage clusters
    const cols = ['#7d1a14', '#b5321f', '#d9632a', '#a82a20'];
    for (let i = 0; i < 18; i++) {
      const ax = (r() - 0.5) * 60 * scale;
      const ay = -75 * scale + (r() - 0.5) * 45 * scale;
      const rad = 16 * scale + r() * 26 * scale;
      const gr = c.createRadialGradient(ax - rad * 0.3, ay - rad * 0.3, 2, ax, ay, rad);
      gr.addColorStop(0, cols[(r() * 4) | 0]);
      gr.addColorStop(1, cols[0]);
      c.fillStyle = gr;
      c.beginPath();
      c.arc(ax, ay, rad, 0, PI2);
      c.fill();
    }
    c.restore();
  }
  
  makeLanterns(c, r) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI2 + (r() - 0.5) * 0.35;
      const d = 560 + 35 + r() * 70;
      const lx = 1200 + Math.cos(a) * d;
      const ly = 1130 + Math.sin(a) * d * 0.72 + 14;
      this.drawLantern(c, lx, ly, 0.65 + r() * 0.55);
    }
  }
  
  drawLantern(c, lx, ly, scale) {
    c.save();
    c.translate(lx, ly);
    c.scale(scale, scale);
    // post
    c.fillStyle = '#4a3e35';
    c.fillRect(-6, 0, 12, 62);
    // body
    c.fillStyle = '#6b5b4e';
    c.beginPath();
    c.moveTo(-19, 62);
    c.lineTo(-14, 32);
    c.lineTo(0, 18);
    c.lineTo(14, 32);
    c.lineTo(19, 62);
    c.fill();
    // roof
    c.fillStyle = '#3a2e26';
    c.beginPath();
    c.moveTo(-24, 32);
    c.lineTo(0, 10);
    c.lineTo(24, 32);
    c.fill();
    // glow
    const gr = c.createRadialGradient(0, 40, 2, 0, 40, 24);
    gr.addColorStop(0, 'rgba(235, 170, 90, 0.55)');
    gr.addColorStop(1, 'rgba(235, 170, 90, 0)');
    c.fillStyle = gr;
    c.beginPath();
    c.arc(0, 40, 24, 0, PI2);
    c.fill();
    c.restore();
  }
  
  makeArenaBoundary(c) {
    c.strokeStyle = 'rgba(130, 98, 78, 0.5)';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(1200, 1130, 560 + 24, 0, PI2);
    c.stroke();
    c.strokeStyle = 'rgba(35, 27, 22, 0.75)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(1200, 1130, 560 - 12, 0, PI2);
    c.stroke();
  }
  
  makeParticles(c, r) {
    for (let i = 0; i < 1100; i++) {
      const a = r() * 7;
      let d = Math.sqrt(r()) * 540;
      if (r() < 0.55) d = 380 + r() * 160;
      c.fillStyle = ['#7d1a14', '#b5321f', '#d9632a', '#e39a35'][(r() * 4) | 0];
      c.globalAlpha = 0.8;
      c.save();
      c.translate(1200 + Math.cos(a) * d, 1130 + Math.sin(a) * d * 0.72);
      c.rotate(r() * 7);
      c.beginPath();
      c.ellipse(0, 0, 2.5 + r() * 3, 1.2 + r() * 1.6, 0, 0, PI2);
      c.fill();
      c.restore();
    }
    c.globalAlpha = 1;
  }
}
