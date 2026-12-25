/**
 * Hollow Meridian — settings & bindings.
 * Persisted to localStorage as `hm_set`, backward-compatible with older saves.
 */
export const DEFAULT_BINDINGS = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  dodge: 'Space',
  hop: 'ShiftLeft',
  shock: 'KeyQ',
  strike: 'KeyF',
  guard: 'KeyE',
  pause: 'Escape'
};

export function bindingGroup(code){
  if (code === 'ShiftRight') return 'ShiftLeft';
  if (code === 'ControlRight') return 'ControlLeft';
  return code;
}

export function canBind(action, code){
  return typeof code === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(code) &&
    !['Tab', 'Enter', 'Unidentified', 'KeyR'].includes(code) &&
    (!['Escape', 'KeyP'].includes(code) || action === 'pause');
}

export const DEFAULTS = {
  vol: 0.9,
  mute: false,
  musicVol: 0.55,
  sfxVol: 0.95,
  zoom: 1,
  shake: 1,
  atm: 1,
  particles: 1,
  dmg: 1,
  diff: 1,
  moveSpeed: 1,
  reducedMotion: 0,
  reducedFlash: 0,
  bindings: { ...DEFAULT_BINDINGS }
};

export const SET = {
  ...DEFAULTS,
  bindings: { ...DEFAULT_BINDINGS }
};

const KEY = 'hm_set';

function clamp(v, lo, hi, fallback){
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
}

export function loadSettings(){
  try {
    const sv = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (sv && typeof sv === 'object') {
      if ('vol' in sv) SET.vol = clamp(sv.vol, 0, 1, DEFAULTS.vol);
      if ('mute' in sv) SET.mute = Boolean(sv.mute);
      if ('musicVol' in sv) SET.musicVol = clamp(sv.musicVol, 0, 1, DEFAULTS.musicVol);
      if ('sfxVol' in sv) SET.sfxVol = clamp(sv.sfxVol, 0, 1, DEFAULTS.sfxVol);
      if ('zoom' in sv) SET.zoom = clamp(sv.zoom, 0.7, 1.3, DEFAULTS.zoom);
      if ('shake' in sv) SET.shake = sv.shake ? 1 : 0;
      if ('atm' in sv) SET.atm = sv.atm ? 1 : 0;
      if ('particles' in sv) SET.particles = clamp(sv.particles, 0.35, 1.25, DEFAULTS.particles);
      if ('dmg' in sv) SET.dmg = sv.dmg ? 1 : 0;
      if ('diff' in sv) SET.diff = clamp(sv.diff, 0.5, 2, DEFAULTS.diff);
      if ('moveSpeed' in sv) SET.moveSpeed = clamp(sv.moveSpeed, 0.1, 1.5, DEFAULTS.moveSpeed);
      if ('reducedMotion' in sv) SET.reducedMotion = sv.reducedMotion ? 1 : 0;
      if ('reducedFlash' in sv) SET.reducedFlash = sv.reducedFlash ? 1 : 0;
      SET.bindings = { ...DEFAULT_BINDINGS };
      if (sv.bindings && typeof sv.bindings === 'object') {
        for (const k in DEFAULT_BINDINGS) {
          if (canBind(k, sv.bindings[k])) {
            SET.bindings[k] = sv.bindings[k];
          }
        }
        const used = new Set();
        for (const action of Object.keys(DEFAULT_BINDINGS)) {
          const code = bindingGroup(SET.bindings[action]);
          if (used.has(code)) SET.bindings[action] = DEFAULT_BINDINGS[action];
          used.add(bindingGroup(SET.bindings[action]));
        }
        if (used.size !== Object.keys(DEFAULT_BINDINGS).length) SET.bindings = { ...DEFAULT_BINDINGS };
      }
    }
  } catch (e) {
    Object.assign(SET, DEFAULTS);
    SET.bindings = { ...DEFAULT_BINDINGS };
  }
}

export function saveSettings(){
  try {
    localStorage.setItem(KEY, JSON.stringify(SET));
  } catch (e) {
    // ignore quota errors
  }
}

export function resetBindings(){
  SET.bindings = { ...DEFAULT_BINDINGS };
  saveSettings();
}

export function resetSettings(){
  Object.assign(SET, DEFAULTS);
  SET.bindings = { ...DEFAULT_BINDINGS };
  saveSettings();
}
