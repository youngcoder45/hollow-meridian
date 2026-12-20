/**
 * Hollow Meridian — input state.
 * Tracks keyboard, mouse position and mouse buttons with edge detection,
 * focus-loss clearing so keys never stick, and remappable action bindings.
 */
import { SET } from './settings.js';

const GAME_PREVENT_KEYS = new Set([
  'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'
]);

const CODE_LABELS = {
  Space: 'Space',
  ShiftLeft: 'Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'Alt',
  AltRight: 'R-Alt',
  Escape: 'Esc',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Bksp',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→'
};

export function formatKey(code){
  if (!code) return '—';
  if (CODE_LABELS[code]) return CODE_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function isTypingTarget(e){
  const el = e && e.target;
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
}

export const Input = {
  keys: {},
  prev: {},
  mx: 0,
  my: 0,
  mouseDown: { 0: false, 1: false, 2: false },
  prevMouse: { 0: false, 1: false, 2: false },
  _captureCb: null,

  captureNextKey(cb){
    this._captureCb = cb;
  },

  cancelCapture(){
    this._captureCb = null;
  },

  handleKey(e, down){
    if (this._captureCb && down) {
      e.preventDefault();
      e.stopPropagation();
      const cb = this._captureCb;
      this._captureCb = null;
      cb(e.code === 'Escape' ? null : e.code);
      return;
    }
    if (GAME_PREVENT_KEYS.has(e.code) && !isTypingTarget(e)) {
      e.preventDefault();
    }
    this.keys[e.code] = down;
  },

  handleMouseMove(rect, clientX, clientY){
    this.mx = clientX - rect.left;
    this.my = clientY - rect.top;
  },

  handleMouseBtn(button, down){
    this.mouseDown[button] = down;
  },

  clearAll(){
    this.keys = {};
    this.prev = {};
    this.mouseDown = { 0: false, 1: false, 2: false };
    this.prevMouse = { 0: false, 1: false, 2: false };
  },

  update(){
    this.prev = Object.assign({}, this.keys);
    this.prevMouse = Object.assign({}, this.mouseDown);
  },

  down(code){ return !!this.keys[code]; },
  pressed(code){ return !!this.keys[code] && !this.prev[code]; },
  released(code){ return !this.keys[code] && !!this.prev[code]; },

  _actionCodes(action){
    const bound = (SET.bindings && SET.bindings[action]) || '';
    if (!bound) return [];
    if (bound === 'ShiftLeft' || bound === 'ShiftRight') return ['ShiftLeft', 'ShiftRight'];
    if (bound === 'ControlLeft' || bound === 'ControlRight') return ['ControlLeft', 'ControlRight'];
    return [bound];
  },

  actionDown(action){
    const codes = this._actionCodes(action);
    for (let i = 0; i < codes.length; i++) if (this.keys[codes[i]]) return true;
    return false;
  },

  actionPressed(action){
    const codes = this._actionCodes(action);
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (this.keys[c] && !this.prev[c]) return true;
    }
    return false;
  },

  actionReleased(action){
    const codes = this._actionCodes(action);
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i];
      if (!this.keys[c] && this.prev[c]) return true;
    }
    return false;
  },

  btnDown(b){ return !!this.mouseDown[b]; },
  btnPressed(b){ return !!this.mouseDown[b] && !this.prevMouse[b]; },
  btnReleased(b){ return !this.mouseDown[b] && !!this.prevMouse[b]; }
};

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => Input.handleKey(e, true), { passive: false });
  window.addEventListener('keyup', e => Input.handleKey(e, false));
  window.addEventListener('mousedown', e => Input.handleMouseBtn(e.button, true), { passive: false });
  window.addEventListener('mouseup', e => Input.handleMouseBtn(e.button, false));
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => Input.clearAll());
  window.addEventListener('pointercancel', () => Input.clearAll());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Input.clearAll();
  });
}
