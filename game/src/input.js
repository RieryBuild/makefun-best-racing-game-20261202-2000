// FROZEN LIGHTHOUSE GP — input.js
// Keyboard + mouse, read fresh every frame. Arrow keys / WASD drive,
// Space is the handbrake (drift), P pauses, R restarts, M mutes, Enter
// or a mouse click confirms on the title and results screens.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

export function createInput() {
  const held = new Set();
  const pressed = new Set();
  let mouseClicked = false;

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) held.delete(action);
  }
  function onMouseDown() { mouseClicked = true; }
  function onBlur() { held.clear(); }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);

  return {
    get up() { return held.has('up'); },
    get down() { return held.has('down'); },
    get left() { return held.has('left'); },
    get right() { return held.has('right'); },
    get drift() { return held.has('drift'); },
    // True once, on the frame the key or click landed.
    consume(action) {
      if (action === ACTION_CONFIRM && mouseClicked) {
        mouseClicked = false;
        return true;
      }
      if (pressed.has(action)) {
        pressed.delete(action);
        return true;
      }
      return false;
    },
    endFrame() {
      pressed.clear();
      mouseClicked = false;
    },
  };
}
