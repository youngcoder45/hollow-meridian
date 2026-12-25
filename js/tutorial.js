/**
 * Hollow Meridian — interactive tutorial & practice mode controller.
 * Guides new players through all 9 core mechanics inside the real combat arena
 * (no faked animations) and persists completion in localStorage (`hm_tutorial_done`).
 */
import { isTutorialDone, setTutorialDone } from './progression.js';

export const TUTORIAL_STEPS = [
  {
    id: 'move',
    index: 1,
    title: 'Movement & Facing',
    prompt: 'Move with WASD and sweep your mouse to aim your stance.',
    goal: 'Move across the courtyard',
    enemy: null
  },
  {
    id: 'strike',
    index: 2,
    title: 'Sword Strikes',
    prompt: 'Press Left Click to slash. Strike the Ashen Footman twice.',
    goal: 'Land 2 sword hits (0/2)',
    enemy: 'foot',
    enemyMode: 'passive'
  },
  {
    id: 'deflect',
    index: 3,
    title: 'Deflection',
    prompt: 'Watch for the white outline flash, then tap Right Click just before impact.',
    goal: 'Deflect 2 strikes (0/2)',
    enemy: 'foot',
    enemyMode: 'std_only'
  },
  {
    id: 'posture',
    index: 4,
    title: 'Posture Break',
    prompt: 'Deflections and strikes fill the foe’s golden posture bar. Break their posture!',
    goal: 'Break the foe’s posture',
    enemy: 'foot',
    enemyMode: 'std_only'
  },
  {
    id: 'dodge',
    index: 5,
    title: 'Dodge-Step',
    prompt: 'Press Space to sidestep swiftly with brief invulnerability frames.',
    goal: 'Perform 2 dodge-steps (0/2)',
    enemy: null
  },
  {
    id: 'counter',
    index: 6,
    title: 'Thrust Counter',
    prompt: 'When a crimson arrow (▲) appears, dodge TOWARD the foe with Space to Pierce Counter.',
    goal: 'Land 1 Pierce Counter',
    enemy: 'lance',
    enemyMode: 'thr_only'
  },
  {
    id: 'hop',
    index: 7,
    title: 'Sweep Hop',
    prompt: 'When an amber arc (⌒) fills around you, press Shift to hop over it.',
    goal: 'Hop over 1 amber sweep',
    enemy: 'reav',
    enemyMode: 'swp_only'
  },
  {
    id: 'deathblow',
    index: 8,
    title: 'Deathblow',
    prompt: 'The foe is staggered (gold ring). Step close and Left Click for a Deathblow!',
    goal: 'Execute 1 Deathblow',
    enemy: 'foot',
    enemyMode: 'staggered'
  },
  {
    id: 'shockwave',
    index: 9,
    title: 'Spirit Emblems & Shockwave',
    prompt: 'You have 4 Spirit Emblems. Press Q to unleash a Shockwave (costs 2 emblems).',
    goal: 'Unleash Q Shockwave',
    enemy: 'foot',
    enemyMode: 'passive'
  }
];

export class TutorialController {
  constructor(){
    this.active = false;
    this.completed = isTutorialDone();
    this.stepIdx = 0;
    this.progress = 0;
    this.moveDist = 0;
    this.advanceTimer = 0;
    this.stepBanner = '';
    this.done = false;
  }

  start(world){
    this.active = true;
    this.done = false;
    this.stepIdx = 0;
    this.progress = 0;
    this.moveDist = 0;
    this.advanceTimer = 0;
    this.enterStep(world, 0);
  }

  stop(){
    this.active = false;
    this.done = false;
  }

  current(){
    if (!this.active || this.stepIdx >= TUTORIAL_STEPS.length) return null;
    return TUTORIAL_STEPS[this.stepIdx];
  }

  goalText(){
    const st = this.current();
    if (!st) return 'Tutorial Complete';
    if (st.id === 'strike') return `Land 2 sword hits (${Math.min(2, this.progress)}/2)`;
    if (st.id === 'deflect') return `Deflect 2 strikes (${Math.min(2, this.progress)}/2)`;
    if (st.id === 'dodge') return `Perform 2 dodge-steps (${Math.min(2, this.progress)}/2)`;
    return st.goal;
  }

  enterStep(world, idx){
    this.stepIdx = idx;
    this.progress = 0;
    this.moveDist = 0;
    this.advanceTimer = 0;
    const st = TUTORIAL_STEPS[idx];
    if (!st) {
      this.finish(world);
      return;
    }

    const P = world.player;
    P.hp = P.maxHp;
    P.po = 0;
    P.stun = 0;
    P.rev = 3;
    P.def = 0;
    P.defFail = 0;
    P.defLock = 0;
    P.tapN = 0;
    world.hazards = [];
    world.enemies = [];

    if (st.id === 'shockwave') {
      P.em = Math.max(4, P.em);
    }

    if (st.enemy) {
      const e = world.spawnTutorialEnemy(st.enemy, st.enemyMode);
      if (st.enemyMode === 'staggered' && e) {
        e.po = 100;
        e.st = 's';
        e.tm = 600;
      }
      if (st.id === 'posture' && e) {
        e.po = 45;
      }
    }

    world.msg = `Lesson ${st.index} · ${st.title}`;
    world.msgSub = st.goal;
    world.msgT = 135;
    world.subT = 135;
  }

  finish(world){
    this.done = true;
    this.completed = true;
    setTutorialDone(true);
    world.msg = 'Training Complete';
    world.msgSub = 'You are ready for the Meridian';
    world.msgT = 160;
    world.subT = 160;
  }

  skip(){
    this.active = false;
    this.done = true;
  }

  completeStep(world, audio){
    if (this.advanceTimer > 0) return;
    this.advanceTimer = 58;
    world.spawnText(world.player.x, world.player.y - 84, 'Lesson Clear', '#ffe28a', 55);
    if (audio && audio.tutorialChime) audio.tutorialChime();
  }

  tick(world, audio){
    if (!this.active || this.done) return;
    const st = this.current();
    if (!st) return;

    // Keep player healthy during tutorial so they can learn stress-free
    if (world.player.hp < 55) world.player.hp = 55;

    if (this.advanceTimer > 0) {
      this.advanceTimer--;
      if (this.advanceTimer <= 0) {
        this.enterStep(world, this.stepIdx + 1);
      }
      return;
    }

    // Ensure the lesson's sparring enemy stays present if accidentally defeated before objective
    if (st.enemy && world.enemies.filter(e => !e.dead).length === 0) {
      const e = world.spawnTutorialEnemy(st.enemy, st.enemyMode);
      if (st.enemyMode === 'staggered' && e) {
        e.po = 100; e.st = 's'; e.tm = 600;
      }
    }
    if (st.id === 'deathblow') {
      const foe = world.enemies.find(e => !e.dead);
      if (foe && foe.st !== 's') {
        foe.po = 100; foe.st = 's'; foe.tm = 600;
      }
    }
  }

  onEvent(kind, value, world, audio){
    if (!this.active || this.done || this.advanceTimer > 0) return;
    const st = this.current();
    if (!st) return;

    if (st.id === 'move' && kind === 'move') {
      this.moveDist += value || 0;
      if (this.moveDist >= 110) this.completeStep(world, audio);
    } else if (st.id === 'strike' && kind === 'strike') {
      this.progress++;
      if (this.progress >= 2) this.completeStep(world, audio);
    } else if (st.id === 'deflect' && kind === 'deflect') {
      this.progress++;
      if (this.progress >= 2) this.completeStep(world, audio);
    } else if (st.id === 'posture' && kind === 'postureBreak') {
      this.completeStep(world, audio);
    } else if (st.id === 'dodge' && kind === 'dodge') {
      this.progress++;
      if (this.progress >= 2) this.completeStep(world, audio);
    } else if (st.id === 'counter' && kind === 'counter') {
      this.completeStep(world, audio);
    } else if (st.id === 'hop' && kind === 'hop') {
      this.completeStep(world, audio);
    } else if (st.id === 'deathblow' && kind === 'deathblow') {
      this.completeStep(world, audio);
    } else if (st.id === 'shockwave' && kind === 'shockwave') {
      this.completeStep(world, audio);
    }
  }
}
