#!/usr/bin/env node
/**
 * Browser smoke test (Playwright Firefox). Run: npm run test:browser
 */
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { chromium, firefox } from 'playwright';
import { createApp } from '../server.js';
import { SPRITE_SHEETS } from '../js/sprite-manifest.js';

const app = createApp(process.env.GAME_TEST_ROOT && resolve(process.env.GAME_TEST_ROOT));
const server = await new Promise((resolve, reject) => {
  const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  listener.on('error', reject);
});
const port = server.address().port;
const engine = process.argv[2] === 'chromium' ? chromium : firefox;
const browser = await engine.launch({ headless: true });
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
  assert.equal(initial.raw, Object.keys(SPRITE_SHEETS).length, 'all compact sheets loaded');
  assert.equal((await page.request.get(`http://127.0.0.1:${port}/assets/sprites/missing.webp`)).status(), 404);

  const ticks = await page.evaluate(() => {
    const { loop } = window.__hm;
    const requestFrame = window.requestAnimationFrame;
    window.requestAnimationFrame = () => {};
    try {
      return [10, 15, 30, 60, 120, 144].map(hz => {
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
  assert.deepEqual(ticks, [60, 60, 60, 60, 60, 60], 'simulation speed is independent of refresh rate');

  // Menu controls toggle.
  await page.click('#btnControls');
  assert.equal(await page.locator('#controls').evaluate(el => el.classList.contains('hidden')), false);
  await page.click('#btnControls');

  // Records modal opens and closes.
  await page.click('#btnRecords');
  assert.equal(await page.locator('#recordsModal').isVisible(), true);
  await page.click('#btnCloseRecords');
  assert.equal(await page.locator('#recordsModal').isVisible(), false);

  await page.click('#btnSettings');
  assert.equal(await page.evaluate(() => document.getElementById('pm').contains(document.activeElement)), true);
  await page.click('#btnTestSound');
  await page.waitForFunction(() => document.getElementById('audioStatus').textContent === 'On', null, { timeout: 15000 })
    .catch(async error => {
      const status = await page.locator('#audioStatus').textContent();
      const state = await page.evaluate(async () => (await import('/js/audio.js')).Audio.ctx?.state ?? 'none');
      throw new Error(`Expected audioStatus "On", got ${JSON.stringify(status)} (AudioContext state: ${state})`, { cause: error });
    });
  await page.locator('#s_vol').press('Home');
  assert.equal(await page.locator('#audioStatus').textContent(), 'Volume at zero');
  const moveDown = page.getByRole('button', { name: 'Move Down: S' });
  await moveDown.click();
  page.once('dialog', dialog => dialog.accept());
  await page.keyboard.press('w');
  assert.equal(await page.getByRole('button', { name: 'Move Down: W' }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Move Up: S' }).count(), 1);
  await page.click('#btnResetSettings');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#pm').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'btnSettings');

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

  const signal = await page.evaluate(async () => {
    const { Audio } = await import('/js/audio.js');
    await Audio.init();
    Audio.setScene('game');
    const peaks = [Audio.musicGain, Audio.sfxGain, Audio.master].map(bus => {
      const meter = Audio.ctx.createAnalyser();
      bus.connect(meter);
      return { bus, meter, samples: new Float32Array(meter.fftSize), peak: 0 };
    });
    for (const { meter } of peaks) meter.connect(Audio.ctx.destination);
    const audioStart = Audio.ctx.currentTime;
    Audio.tone(440, 0, 1.5, 'sine', 0.1, null, 0, 'music');
    Audio.tone(220, 0, 1.5, 'sine', 0.1);
    Audio.swing();
    const deadline = Date.now() + 2000;
    while (Audio.ctx.currentTime < audioStart + 0.1 && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    for (let i = 0; i < 30; i++) {
      for (const { meter, samples } of peaks) meter.getFloatTimeDomainData(samples);
      for (const channel of peaks) channel.peak = Math.max(channel.peak, ...channel.samples.map(Math.abs));
      await new Promise(resolve => setTimeout(resolve, 22));
    }
    for (const { bus, meter } of peaks) {
      bus.disconnect(meter);
      meter.disconnect(Audio.ctx.destination);
    }
    return peaks.map(({ peak }) => peak);
  });
  assert.ok(signal.every(peak => peak > 0.001), `music, combat and the master bus produce output: ${signal}`);
  await page.click('#btnSoundHud');
  assert.equal(await page.locator('#btnSoundHud').textContent(), 'Muted');
  const mutedGain = await page.evaluate(async () => {
    const { Audio } = await import('/js/audio.js');
    const gain = Audio.master.gain.value;
    await Audio.ctx.suspend();
    return gain;
  });
  assert.equal(mutedGain, 0);
  await page.click('#btnSoundHud');
  await page.waitForFunction(async () => (await import('/js/audio.js')).Audio.ctx.state === 'running');
  await page.evaluate(() => document.getElementById('game').focus());

  const tap = await page.evaluate(async () => {
    const { Input } = await import('/js/input.js');
    const canvas = document.getElementById('game');
    canvas.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    canvas.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    canvas.dispatchEvent(new MouseEvent('mousedown', { button: 2, bubbles: true }));
    canvas.dispatchEvent(new MouseEvent('mouseup', { button: 2, bubbles: true }));
    const result = [Input.actionPressed('dodge'), Input.btnPressed(2), Input.actionDown('dodge'), Input.btnDown(2)];
    Input.update();
    return [...result, Input.actionPressed('dodge'), Input.btnPressed(2)];
  });
  assert.deepEqual(tap, [true, true, false, false, false, false], 'quick taps survive release until one tick consumes them');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__hm.world.S.swings > 0);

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
  const moveSpeed = page.getByRole('slider', { name: 'Walk speed' });
  assert.equal(await moveSpeed.inputValue(), '100');
  await moveSpeed.press('Home');
  assert.equal(await page.locator('#moveSpeedVal').textContent(), '10%');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('hm_set')).moveSpeed), 0.1);
  await page.click('#btnResetSettings');
  assert.equal(await moveSpeed.inputValue(), '100');
  await page.click('#rs');
  assert.equal(await page.evaluate(() => window.__hm.world.paused), false);

  const progression = await page.evaluate(async () => {
    const { World } = await import('/js/world.js');
    const { TUTORIAL_STEPS } = await import('/js/tutorial.js');
    const { loadRecords } = await import('/js/progression.js');
    const silent = new Proxy({}, { get: () => () => {} });
    const input = { mx: 0, my: 0, actionDown: () => false, actionPressed: () => false, btnDown: () => false, btnPressed: () => false };
    const w = new World(1280, 800);
    const step = (count) => { for (let i = 0; i < count; i++) w.update(input, silent); };
    const align = e => { e.x = w.player.x + 35; e.y = w.player.y; w.player.fa = 0; w.player.hitIds.clear(); };
    localStorage.setItem('hm_records', JSON.stringify({ totalRuns: '9', bestGrade: 'bad', totalKills: -5 }));
    const migrated = loadRecords();
    w.enemies.forEach(align);
    w.playerStrike(w.player, silent);
    const wideStrike = [w.S.hits, w.S.swings];
    w.player.shock = true;
    w.playerStrike(w.player, silent);
    const shockwave = [w.S.hits, w.S.swings];
    w.player.hp = 0;
    step(4);
    const emberReturn = [w.player.rev, w.player.hp];
    for (let wave = 0; wave < 3; wave++) {
      for (const enemy of w.enemies) {
        w.lethalHit(enemy, silent);
        if (enemy.k === 'revenant') {
          step(105);
          if (enemy.dead || !enemy.revived) throw new Error('Revenant did not resurrect once');
          w.lethalHit(enemy, silent);
        }
      }
      step(101);
    }
    const boss = w.enemies[0];
    align(boss);
    boss.hp = boss.mhp * 0.5;
    w.checkBossPhase(silent);
    const phase = [boss.phase, w.hazards.length];
    boss.st = 's';
    w.playerStrike(w.player, silent);
    const firstPip = [boss.pips, boss.dead];
    align(boss);
    boss.st = 's';
    w.playerStrike(w.player, silent);
    step(80);
    const result = [w.state, w.wavesCleared, loadRecords().totalRuns, w.S.db];
    Object.assign(window.__hm, { world: w });
    const tutorial = new World(1280, 800);
    tutorial.reset('tutorial');
    for (const lesson of TUTORIAL_STEPS) {
      const event = lesson.id === 'posture' ? 'postureBreak' : lesson.id;
      tutorial.tutorial.onEvent(event, 120, tutorial, silent);
      tutorial.tutorial.onEvent(event, 120, tutorial, silent);
      for (let i = 0; i < 58; i++) tutorial.tutorial.tick(tutorial, silent);
    }
    return { migrated, wideStrike, shockwave, emberReturn, phase, firstPip, result, tutorial: localStorage.getItem('hm_tutorial_done') };
  });
  assert.equal(progression.migrated.totalRuns, 9);
  assert.equal(progression.migrated.bestGrade, '—');
  assert.equal(progression.migrated.totalKills, 0);
  assert.deepEqual(progression.wideStrike, [1, 1]);
  assert.deepEqual(progression.shockwave, [2, 2]);
  assert.deepEqual(progression.emberReturn, [0, 50]);
  assert.deepEqual(progression.phase, [2, 4]);
  assert.deepEqual(progression.firstPip, [1, false]);
  assert.deepEqual(progression.result, ['VICTORY', 4, 10, 2]);
  assert.equal(progression.tutorial, '1');

  await page.locator('#gameover').waitFor({ state: 'visible' });
  await page.keyboard.press('R');
  await page.waitForFunction(() => window.__hm.state === 'MENU');
  await page.reload();
  await page.locator('#tutBadge').waitFor({ state: 'visible' });
  await page.click('#btnRecords');
  assert.match(await page.locator('#recWins').textContent(), /1 \/ 10/);
  await page.keyboard.press('Escape');

  const touchPage = await browser.newPage({ hasTouch: true, viewport: { width: 800, height: 600 } });
  await touchPage.goto(`http://127.0.0.1:${port}/`);
  await touchPage.locator('#btnStart').tap();
  await touchPage.getByRole('button', { name: 'Strike', exact: true }).tap();
  await touchPage.waitForFunction(() => window.__hm.world.S.swings > 0);
  const pad = await touchPage.evaluate(async () => {
    const { Input } = await import('/js/input.js');
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{
      mapping: 'standard',
      axes: [0.8, 0, 0, -0.9],
      buttons: Array.from({ length: 16 }, (_, index) => ({ pressed: index === 4 }))
    }] });
    Input.pollGamepad();
    return [Input.actionDown('right'), Input.actionPressed('guard'), Input.aim()];
  });
  assert.deepEqual(pad, [true, true, -Math.PI / 2]);
  await touchPage.close();

  assert.deepEqual(errors, [], 'no page errors or console errors');
  await page.route('**/assets/sprites/footman.webp', async route => {
    const response = await page.request.get(`http://127.0.0.1:${port}/assets/sprites/portrait_hero.webp`);
    await route.fulfill({ response });
  });
  await page.reload();
  await page.locator('#assetStatus').waitFor({ state: 'visible' });
  const degraded = await page.evaluate(() => ({
    ready: window.__hm.assets.spritesReady,
    failures: window.__hm.assets.failedAssets
  }));
  assert.equal(degraded.ready, false);
  assert.match(degraded.failures[0], /Unexpected dimensions for assets\/sprites\/footman\.webp/);
  console.log(`${engine.name()} smoke test passed.`);
} finally {
  await browser.close();
  server.close();
}
