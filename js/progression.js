/**
 * Hollow Meridian — replayability progression.
 * Pure localStorage-backed performance grading, achievements, run records,
 * and tutorial completion state. No network calls or accounts required.
 */

const KEY_ACH = 'hm_achievements';
const KEY_REC = 'hm_records';
const KEY_TUT = 'hm_tutorial_done';

export const ACHIEVEMENTS = [
  { id: 'first_blood',     title: 'First Blood',            desc: 'Land your first deathblow.' },
  { id: 'perfect_rhythm',  title: 'Perfect Rhythm',         desc: 'Land 3 perfect deflections in a row.' },
  { id: 'untouched',       title: 'Untouched',              desc: 'Clear a wave taking zero damage.' },
  { id: 'last_stand',      title: 'Last Stand',             desc: 'Clear a wave or boss below 25% health.' },
  { id: 'blade_dancer',    title: 'Blade Dancer',           desc: 'Pull off 3 counters or sweep hops in one run.' },
  { id: 'master_meridian', title: 'Master of the Meridian', desc: 'Complete all 4 waves and defeat Matsuri.' }
];

function safeGet(key, fallback){
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function safeSet(key, val){
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    // ignore storage errors
  }
}

export function loadUnlockedAchievements(){
  const arr = safeGet(KEY_ACH, []);
  return Array.isArray(arr) ? arr : [];
}

export function loadRecords(){
  const def = {
    bestScore: 0,
    bestGrade: '—',
    bestStreak: 0,
    bestPerfectStreak: 0,
    totalRuns: 0,
    victories: 0,
    totalKills: 0,
    totalDeathblows: 0
  };
  const sv = safeGet(KEY_REC, null);
  if (!sv || typeof sv !== 'object') return def;
  for (const field of Object.keys(def)) {
    if (field === 'bestGrade') {
      if (typeof sv[field] === 'string' && Object.hasOwn(GRADE_RANK, sv[field])) def[field] = sv[field];
    } else if (typeof sv[field] === 'number' || typeof sv[field] === 'string') {
      const count = Number(sv[field]);
      if (Number.isSafeInteger(count) && count >= 0) def[field] = count;
    }
  }
  return def;
}

export function isTutorialDone(){
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(KEY_TUT) === '1';
  } catch (e) {
    return false;
  }
}

export function setTutorialDone(done = true){
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(KEY_TUT, done ? '1' : '0');
  } catch (e) {
    // ignore storage errors
  }
}

const GRADE_RANK = { S: 5, A: 4, B: 3, C: 2, D: 1, '—': 0 };

/**
 * Fair end-of-run grading balanced across:
 * - Completion (max 35 pts)
 * - Damage control (max 25 pts)
 * - Deflection mastery & consistency (max 20 pts)
 * - Counters & deathblows (max 12 pts)
 * - Gentle pace bonus (max 8 pts — rewards efficiency without over-weighting speed)
 */
export function computeGrade(s){
  const victory = !!s.victory;
  const wavesCleared = Math.max(0, Math.min(4, Number(s.wavesCleared) || 0));
  const damageTaken = Math.max(0, Number(s.damageTaken) || 0);
  const deflects = Math.max(0, Number(s.deflects) || 0);
  const perfects = Math.max(0, Number(s.perfects) || 0);
  const counters = Math.max(0, Number(s.counters) || 0);
  const hops = Math.max(0, Number(s.hops) || 0);
  const deathblows = Math.max(0, Number(s.deathblows) || 0);
  const timeSecs = Math.max(1, Number(s.timeSecs) || 1);

  const completionPts = victory ? 35 : (wavesCleared / 4) * 26;
  const damagePts = Math.max(0, 25 - damageTaken * 0.14);
  const deflectRatio = deflects > 0 ? perfects / deflects : 0;
  const deflectPts = Math.min(20, deflects * 1.4 + deflectRatio * 10);
  const skillPts = Math.min(12, counters * 2.5 + hops * 1.8 + deathblows * 1.2);
  // Gentle pace: full 8 pts up to 180s on victory (or proportional), tapers softly to 2 pts
  const pacePts = victory
    ? Math.max(2, Math.min(8, 8 - Math.max(0, timeSecs - 180) * 0.025))
    : Math.min(4, wavesCleared);

  const total = Math.round(Math.max(0, Math.min(100,
    completionPts + damagePts + deflectPts + skillPts + pacePts
  )));

  let grade = 'D';
  if (victory && total >= 84) grade = 'S';
  else if (total >= 72) grade = 'A';
  else if (total >= 56) grade = 'B';
  else if (total >= 38) grade = 'C';

  return {
    grade,
    rating: total,
    breakdown: {
      completion: Math.round(completionPts),
      defense: Math.round(damagePts),
      deflection: Math.round(deflectPts),
      technique: Math.round(skillPts),
      pace: Math.round(pacePts)
    }
  };
}

export function evaluateAchievements(s, unlockedIds){
  const have = new Set(unlockedIds || []);
  const newly = [];
  const check = (id, cond) => {
    if (cond && !have.has(id)) {
      have.add(id);
      const meta = ACHIEVEMENTS.find(a => a.id === id);
      if (meta) newly.push(meta);
    }
  };

  check('first_blood', (s.deathblows || 0) >= 1);
  check('perfect_rhythm', (s.bestPerfectStreak || 0) >= 3);
  check('untouched', !!s.waveNoDamage);
  check('last_stand', !!s.lastStandClear);
  check('blade_dancer', ((s.counters || 0) + (s.hops || 0)) >= 3);
  check('master_meridian', !!s.victory);

  return newly;
}

export function unlockAchievement(id){
  const list = loadUnlockedAchievements();
  if (list.includes(id)) return null;
  const meta = ACHIEVEMENTS.find(a => a.id === id);
  if (!meta) return null;
  list.push(id);
  safeSet(KEY_ACH, list);
  return meta;
}

export function recordRun(summary){
  const gradeInfo = computeGrade(summary);
  const rec = loadRecords();
  rec.totalRuns += 1;
  if (summary.victory) rec.victories += 1;
  rec.bestScore = Math.max(rec.bestScore, Math.round(summary.score || 0));
  if ((GRADE_RANK[gradeInfo.grade] || 0) > (GRADE_RANK[rec.bestGrade] || 0)) {
    rec.bestGrade = gradeInfo.grade;
  }
  rec.bestStreak = Math.max(rec.bestStreak, summary.bestStreak || 0);
  rec.bestPerfectStreak = Math.max(rec.bestPerfectStreak, summary.bestPerfectStreak || 0);
  rec.totalKills += summary.kills || 0;
  rec.totalDeathblows += summary.deathblows || 0;
  safeSet(KEY_REC, rec);

  const unlocked = loadUnlockedAchievements();
  const newly = evaluateAchievements(summary, unlocked);
  if (newly.length) {
    const merged = Array.from(new Set([...unlocked, ...newly.map(a => a.id)]));
    safeSet(KEY_ACH, merged);
  }
  return { gradeInfo, records: rec, newAchievements: newly };
}
