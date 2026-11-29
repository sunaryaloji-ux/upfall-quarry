// Keyboard and mouse. Held keys walk and jump; the mouse aims at a cell and its buttons dig and
// place while held; 1 to 5 pick a block and the wheel cycles the hotbar. One-shot presses (confirm,
// pause, flip) are queued as bit flags and taken once by the loop.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLIP = 4;
export const SLOTS = 5;

export function createInput(canvas, view, onFirstGesture) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false, inside: false };
  let actions = 0;
  let slot = -1;
  let gestureSeen = false;

  function gesture() {
    if (gestureSeen) return;
    gestureSeen = true;
    if (onFirstGesture) onFirstGesture();
  }

  window.addEventListener('keydown', (event) => {
    gesture();
    if (['Space', 'Enter'].includes(event.code) && !event.repeat) actions |= ACTION_CONFIRM;
    if (['KeyP', 'Escape'].includes(event.code) && !event.repeat) actions |= ACTION_PAUSE;
    if (event.code === 'KeyF' && !event.repeat) actions |= ACTION_FLIP;
    if (/^Digit[1-5]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.dig = false;
    mouse.place = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
    mouse.dig = false;
    mouse.place = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
    mouse.inside = true;
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.dig = false;
    if (event.button === 2) mouse.place = false;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    const step = event.deltaY > 0 ? 1 : -1;
    slot = (slot < 0 ? 0 : slot) + step;
    slot = ((slot % SLOTS) + SLOTS) % SLOTS;
  }, { passive: false });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    holds(code) {
      return held.has(code);
    },
    release() {
      held.clear();
      mouse.dig = false;
      mouse.place = false;
    },
  };
}
