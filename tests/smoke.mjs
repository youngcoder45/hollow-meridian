#!/usr/bin/env node
/**
 * Browser smoke test (Playwright Firefox). Run: npm run test:browser
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { firefox } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.json': 'application/json',
  '.md': 'text/markdown; charset=utf-8'
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()){
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const browser = await firefox.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', err => errors.push(err.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });

try {
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__hm && window.__hm.ready === true, null, { timeout: 15000 });

  const initial = await page.evaluate(() => ({
    canvasW: document.getElementById('game').width,
    canvasH: document.getElementById('game').height,
    sprites: window.__hm.assets.spritesReady,
    raw: Object.keys(window.__hm.assets.raw).length
  }));
  assert.ok(initial.canvasW > 600 && initial.canvasH > 400, 'canvas resized for the viewport');
  assert.equal(initial.sprites, true, 'sprite sheets loaded');
  assert.ok(initial.raw >= 5, 'all compact sheets loaded');

  const ticks = await page.evaluate(() => {
    const { loop } = window.__hm;
    const requestFrame = window.requestAnimationFrame;
    window.requestAnimationFrame = () => {};
    try {
      return [30, 60, 120, 144].map(hz => {
        let updates = 0;
        const game = {
          state: 'PLAYING', last: 0, simulationFrames: 0,
          world: { update(){ updates++; } },
          renderer: { draw(){} }, updateHUD(){}
        };
        for (let frame = 1; frame <= hz; frame++) loop.call(game, frame * 1000 / hz);
        return updates;
      });
    } finally {
      window.requestAnimationFrame = requestFrame;
    }
  });
  assert.deepEqual(ticks, [60, 60, 60, 60], 'simulation speed is independent of refresh rate');

  // Menu controls toggle.
  await page.click('#btnControls');
  assert.equal(await page.locator('#controls').evaluate(el => el.classList.contains('hidden')), false);
  await page.click('#btnControls');

  // Records modal opens and closes.
  await page.click('#btnRecords');
  assert.equal(await page.locator('#recordsModal').isVisible(), true);
  await page.click('#btnCloseRecords');
  assert.equal(await page.locator('#recordsModal').isVisible(), false);

  // Tutorial and practice modes start from the menu.
  await page.click('#btnTutorial');
  await page.waitForFunction(() => window.__hm.world.mode === 'tutorial');
  assert.equal(await page.locator('#tutorialCard').isVisible(), true);
  await page.evaluate(() => window.__hm.showMenu());
  await page.click('#btnPractice');
  await page.waitForFunction(() => window.__hm.world.mode === 'practice');
  assert.equal(await page.locator('#practiceBar').isVisible(), true);
  await page.evaluate(() => window.__hm.showMenu());

  // Start the run.
  await page.click('#btnStart');
  await page.waitForFunction(() => window.__hm.world.state === 'PLAYING');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('#menu').evaluate(el => el.classList.contains('hidden')), true);
  assert.equal(await page.locator('#hud').evaluate(el => el.classList.contains('hidden')), false);
  assert.equal(await page.locator('#wave').textContent(), 'Wave 1 / 4');
  assert.equal(await page.locator('#gameover').isVisible(), false);

  // Shift hop works and both timers expire.
  await page.keyboard.down('Shift');
  await page.waitForTimeout(90);
  assert.ok(await page.evaluate(() => window.__hm.world.player.hop > 0), 'Shift starts a hop');
  await page.keyboard.up('Shift');

  await page.keyboard.down('Space');
  await page.waitForTimeout(70);
  await page.keyboard.up('Space');
  await page.waitForTimeout(380);
  assert.equal(await page.evaluate(() => window.__hm.world.player.iv), 0, 'dodge i-frames expire');
  assert.equal(await page.evaluate(() => window.__hm.world.player.def), 0, 'deflect window is idle');

  // Right-click tap sets and expires deflect frames.
  await page.mouse.click(640, 400, { button: 'right', delay: 80 });
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => window.__hm.world.player.def), 0, 'deflect window expires');

  // Combat rules: front deflect, no back deflect, grab ignores guard.
  const combat = await page.evaluate(() => {
    const w = window.__hm.world;
    const P = w.player;
    const e = w.enemies[0];
    const stub = {
      perfect(){}, deflect(){}, hit(){}, hurt(){}, block(){}, postureBreak(){},
      emblem(){}, deathblow(){}, enemyDeath(){}, danger(){}
    };
    const faceEnemy = () => { P.fa = Math.atan2(e.y - P.y, e.x - P.x); };
    const aimAtPlayer = () => { e.lk = Math.atan2(P.y - e.y, P.x - e.x); };
    e.x = P.x + 70; e.y = P.y;

    P.hp = 100; P.def = 12; P.gd = 0; faceEnemy(); aimAtPlayer();
    e.st = 't'; e.at = 'std'; e.tm = e.du = 30;
    let before = w.S.df;
    w.enemyStrike(e, P, stub);
    const frontDeflect = w.S.df > before && P.hp === 100;

    P.hp = 100; P.def = 12; P.gd = 0; P.fa = Math.PI; aimAtPlayer();
    before = w.S.df;
    e.st = 't'; e.at = 'std'; e.tm = e.du = 30;
    w.enemyStrike(e, P, stub);
    const backHit = P.hp < 100 && w.S.df === before;

    P.hp = 100; P.def = 0; P.gd = 1; faceEnemy();
    e.x = P.x + 20; e.y = P.y; aimAtPlayer();
    e.st = 't'; e.at = 'grab'; e.tm = e.du = 30;
    w.enemyStrike(e, P, stub);
    const grabIgnoresGuard = P.hp <= 65;

    w.reset();
    return { frontDeflect, backHit, grabIgnoresGuard };
  });
  assert.equal(combat.frontDeflect, true, 'front deflect avoids damage');
  assert.equal(combat.backHit, true, 'attacks from behind are not deflected');
  assert.equal(combat.grabIgnoresGuard, true, 'grab ignores guard');

  // Pause with Escape and resume.
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hm.world.paused === true);
  assert.equal(await page.locator('#pm').isVisible(), true);
  const moveSpeed = page.getByRole('slider', { name: 'Movement speed' });
  assert.equal(await moveSpeed.inputValue(), '100');
  await moveSpeed.press('Home');
  assert.equal(await page.locator('#moveSpeedVal').textContent(), '10%');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('hm_set')).moveSpeed), 0.1);
  await page.click('#btnResetSettings');
  assert.equal(await moveSpeed.inputValue(), '100');
  await page.click('#rs');
  assert.equal(await page.evaluate(() => window.__hm.world.paused), false);

  // R returns to menu from the end screen.
  await page.evaluate(() => { window.__hm.world.state = 'VICTORY'; });
  await page.waitForTimeout(120);
  assert.equal(await page.locator('#gameover').isVisible(), true);
  assert.ok((await page.locator('#endWave').textContent()).length > 0, 'end screen shows run stats');
  await page.keyboard.press('R');
  await page.waitForFunction(() => window.__hm.state === 'MENU');
  assert.equal(await page.locator('#menu').isVisible(), true);

  assert.deepEqual(errors, [], 'no page errors or console errors');
  console.log('Firefox smoke test passed.');
} finally {
  await browser.close();
  server.close();
}
