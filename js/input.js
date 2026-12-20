/**
 * Hollow Meridian &mdash; input state.
 * Tracks keyboard, mouse position and mouse buttons with edge detection.
 */
export const Input = {
  keys: {},
  prev: {},
  mx: 0,
  my: 0,
  mouseDown: { 0: false, 1: false, 2: false },
  prevMouse: { 0: false, 1: false, 2: false },

  handleKey(e, down){ this.keys[e.code] = down; },
  handleMouseMove(rect, clientX, clientY){
    this.mx = clientX - rect.left;
    this.my = clientY - rect.top;
  },
  handleMouseBtn(button, down){
    this.mouseDown[button] = down;
  },

  update(){
    this.prev = Object.assign({}, this.keys);
    this.prevMouse = Object.assign({}, this.mouseDown);
  },

  down(code){ return !!this.keys[code]; },
  pressed(code){ return !!this.keys[code] && !this.prev[code]; },
  released(code){ return !this.keys[code] && !!this.prev[code]; },

  btnDown(b){ return !!this.mouseDown[b]; },
  btnPressed(b){ return !!this.mouseDown[b] && !this.prevMouse[b]; },
  btnReleased(b){ return !this.mouseDown[b] && !!this.prevMouse[b]; }
};

window.addEventListener('keydown', e => Input.handleKey(e, true), { passive: false });
window.addEventListener('keyup', e => Input.handleKey(e, false));
window.addEventListener('mousedown', e => Input.handleMouseBtn(e.button, true), { passive: false });
window.addEventListener('mouseup', e => Input.handleMouseBtn(e.button, false));
window.addEventListener('contextmenu', e => e.preventDefault());
