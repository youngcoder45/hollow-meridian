/**
 * Hollow Meridian &mdash; settings.
 * Master volume, camera zoom, screen shake, atmosphere, damage numbers,
 * and difficulty. Persisted to localStorage as `hm_set`.
 */
export const SET = {
  vol: 0.9,
  zoom: 1,
  shake: 1,
  atm: 1,
  dmg: 1,
  diff: 1
};

const KEY = 'hm_set';
const DEFAULTS = {
  vol: 0.9,
  zoom: 1,
  shake: 1,
  atm: 1,
  dmg: 1,
  diff: 1
};

export function loadSettings(){
  try{
    const sv = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const kk in sv){
      if (kk in SET) SET[kk] = Number(sv[kk]);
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
