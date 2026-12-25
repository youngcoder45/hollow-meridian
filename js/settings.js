/**
 * Hollow Meridian — settings.
 * Master volume, camera zoom, screen shake, atmosphere, damage numbers,
 * difficulty and mute. Persisted to localStorage as `hm_set`.
 */
export const SET = {
  vol: 0.9,
  zoom: 1,
  shake: 1,
  atm: 1,
  dmg: 1,
  diff: 1,
  mute: false
};

const KEY = 'hm_set';
const DEFAULTS = {
  vol: 0.9,
  zoom: 1,
  shake: 1,
  atm: 1,
  dmg: 1,
  diff: 1,
  mute: false
};
const LIMITS = {
  vol: [0, 1],
  zoom: [0.7, 1.3],
  shake: [0, 1],
  atm: [0, 1],
  dmg: [0, 1],
  diff: [0.6, 1.5]
};

function clamp(key, value){
  const v = Number(value);
  if (!Number.isFinite(v)) return DEFAULTS[key];
  const [lo, hi] = LIMITS[key];
  return Math.max(lo, Math.min(hi, v));
}

export function loadSettings(){
  try{
    const sv = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const kk of Object.keys(DEFAULTS)){
      if (!(kk in sv)) continue;
      if (kk === 'mute') SET.mute = Boolean(sv.mute);
      else SET[kk] = clamp(kk, sv[kk]);
    }
  } catch (e){
    Object.assign(SET, DEFAULTS);
  }
}

export function saveSettings(){
  try{
    localStorage.setItem(KEY, JSON.stringify(SET));
  } catch (e){
    // ignore quota errors
  }
}

export function resetSettings(){
  Object.assign(SET, DEFAULTS);
  saveSettings();
}
