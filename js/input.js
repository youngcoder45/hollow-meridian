/**
 * Hollow Meridian — input state.
 * Tracks keyboard, mouse position and mouse buttons with edge detection,
 * focus-loss clearing so keys never stick, and remappable action bindings.
 */
import { bindingGroup, SET } from './settings.js';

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
  keyPresses: new Set(),
  mx: 0,
  my: 0,
  mouseDown: { 0: false, 1: false, 2: false },
  mousePresses: new Set(),
  mouseAim: true,
  touchActions: new Set(),
  padActions: new Set(),
  virtualPresses: new Set(),
  _captureCb: null,

  captureNextKey(cb){
    this._captureCb = cb;
  },

  cancelCapture(){
    this._captureCb = null;
  },

  handleKey(e, down){
    if (this._captureCb && down && !e.repeat) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const cb = this._captureCb;
      this._captureCb = null;
      cb(e.code === 'Escape' ? null : e.code);
      return;
    }
    const onControl = isTypingTarget(e) || (e.target?.tagName === 'BUTTON' && e.code === 'Space');
    if (GAME_PREVENT_KEYS.has(e.code) && !onControl) {
      e.preventDefault();
    }
    if (down && (onControl || e.repeat)) return;
    const code = bindingGroup(e.code);
    if (down && !this.keys[e.code] &&
        !Object.keys(this.keys).some(held => this.keys[held] && bindingGroup(held) === code)) {
      this.keyPresses.add(code);
    }
    this.keys[e.code] = down;
  },

  handleMouseMove(rect, clientX, clientY){
    this.mx = clientX - rect.left;
    this.my = clientY - rect.top;
    this.mouseAim = true;
  },

  handleMouseBtn(button, down){
    if (down && !this.mouseDown[button]) this.mousePresses.add(button);
    this.mouseDown[button] = down;
  },

  clearAll(){
    this.keys = {};
    this.mouseDown = { 0: false, 1: false, 2: false };
    this.touchActions.clear();
    this.update();
  },

  update(){
    this.keyPresses.clear();
    this.mousePresses.clear();
    this.virtualPresses.clear();
  },

  down(code){ return !!this.keys[code]; },
  pressed(code){ return this.keyPresses.has(code); },

  setTouchAction(action, down){
    if (down) {
      if (!this.touchActions.has(action)) this.virtualPresses.add(action);
      this.touchActions.add(action);
    } else {
      this.touchActions.delete(action);
    }
  },

  actionDown(action){
    if (this.touchActions.has(action) || this.padActions.has(action)) return true;
    const code = bindingGroup(SET.bindings[action]);
    if (this.down(code)) return true;
    return (code === 'ShiftLeft' && this.down('ShiftRight')) || (code === 'ControlLeft' && this.down('ControlRight'));
  },

  actionPressed(action){
    return this.pressed(bindingGroup(SET.bindings[action])) || this.virtualPresses.has(action);
  },

  pollGamepad(){
    const pad = Array.from(navigator.getGamepads?.() || []).find(gamepad => gamepad?.mapping === 'standard');
    const actions = new Set();
    if (pad) {
      const pressed = index => pad.buttons[index]?.pressed;
      for (const [action, button, axis] of [
        ['left', 14, -pad.axes[0]], ['right', 15, pad.axes[0]],
        ['up', 12, -pad.axes[1]], ['down', 13, pad.axes[1]],
        ['dodge', 0, 0], ['hop', 1, 0], ['strike', 2, 0], ['shock', 3, 0],
        ['guard', 4, 0], ['pause', 9, 0]
      ]) {
        if (pressed(button) || axis > 0.35) actions.add(action);
      }
    }
    for (const action of actions) if (!this.padActions.has(action)) this.virtualPresses.add(action);
    this.padActions = actions;
    this.padAim = pad && Math.hypot(pad.axes[2], pad.axes[3]) > 0.35
      ? Math.atan2(pad.axes[3], pad.axes[2]) : undefined;
  },

  aim(){
    if (this.padAim !== undefined) {
      this.mouseAim = false;
      return this.padAim;
    }
    const active = code => !Object.values(SET.bindings).includes(code) && (this.down(code) || this.pressed(code));
    const x = Number(active('ArrowRight')) - Number(active('ArrowLeft'));
    const y = Number(active('ArrowDown')) - Number(active('ArrowUp'));
    if (x || y) {
      this.mouseAim = false;
      return Math.atan2(y, x);
    }
  },

  btnDown(b){ return !!this.mouseDown[b]; },
  btnPressed(b){ return this.mousePresses.has(b); }
};

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', e => Input.handleKey(e, true), { passive: false });
  window.addEventListener('keyup', e => Input.handleKey(e, false));
  window.addEventListener('mousedown', e => {
    if (e.target.id === 'game') {
      e.target.focus();
      Input.handleMouseBtn(e.button, true);
    }
  }, { passive: false });
  window.addEventListener('mouseup', e => Input.handleMouseBtn(e.button, false));
  window.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => Input.clearAll());
  window.addEventListener('pointercancel', () => Input.clearAll());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Input.clearAll();
  });
}
