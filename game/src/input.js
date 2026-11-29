// Keyboard input for two players on one keyboard. Held keys give a steering direction
// and a held guard; one-shot presses (jump, light, heavy, shot, menu keys) are queued as
// edges and taken once by the loop, so a press between two frames is never lost and never
// counted twice. A key released while the tab is hidden never sends keyup: letting go of
// everything on blur covers that.

export const ACTION_CONFIRM = 1;
export const ACTION_TWOPLAYER = 2;
export const ACTION_PAUSE = 4;
export const ACTION_TITLE = 8;

const P1_KEYS = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', guard: 'KeyS', light: 'KeyF', heavy: 'KeyG', shot: 'KeyE' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', guard: 'ArrowDown', light: 'KeyK', heavy: 'KeyL', shot: 'KeyO' };

const SCROLL_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

export function createInput() {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (SCROLL_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) {
      pressed.add(event.code);
      if (event.code === 'Enter') actions |= ACTION_CONFIRM;
      else if (event.code === 'KeyK') actions |= ACTION_TWOPLAYER;
      else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
      else if (event.code === 'KeyT') actions |= ACTION_TITLE;
    }
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    pressed.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  function playerState(keys) {
    return {
      dir: (held.has(keys.right) ? 1 : 0) - (held.has(keys.left) ? 1 : 0),
      jump: pressed.has(keys.jump),
      guard: held.has(keys.guard),
      light: pressed.has(keys.light),
      heavy: pressed.has(keys.heavy),
      shot: pressed.has(keys.shot),
    };
  }

  return {
    /** Both players' inputs for this frame; the one-shot edges are consumed by the call. */
    poll() {
      const p1 = playerState(P1_KEYS);
      const p2 = playerState(P2_KEYS);
      pressed.clear();
      return { p1, p2 };
    },
    /** The one-shot menu presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
