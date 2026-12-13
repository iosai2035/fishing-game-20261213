// Lantern Cove — unified input: keyboard, mouse and touch all funnel into the
// same three verbs (press / release / key) plus button hit-testing, so every
// control scheme plays identically. Coordinates are mapped from CSS pixels
// into the game's fixed 1280×720 logical space.

import { W, H } from './render.js';

export function attachInput(canvas, handlers) {
  const toGame = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  let pointerDown = false;
  const press = (x, y) => {
    if (pointerDown) return;
    pointerDown = true;
    handlers.press(x, y);
  };
  const release = () => {
    if (!pointerDown) return;
    pointerDown = false;
    handlers.release();
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    const p = toGame(e.clientX, e.clientY);
    press(p.x, p.y);
    e.preventDefault();
  });
  canvas.addEventListener('pointerup', (e) => { release(); e.preventDefault(); });
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  let spaceDown = false;
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    if (key === ' ' || key === 'spacebar' || key === 'enter') {
      e.preventDefault();
      if (!spaceDown) { spaceDown = true; handlers.press(-1, -1); }
      return;
    }
    if (key.startsWith('arrow')) e.preventDefault();
    handlers.key(key);
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (key === ' ' || key === 'spacebar' || key === 'enter') {
      e.preventDefault();
      spaceDown = false;
      handlers.release();
    }
  });
  // Losing focus mid-hold must not leave the reel stuck on.
  window.addEventListener('blur', () => { spaceDown = false; release(); });

  return {
    // Buttons are re-registered by the renderer every frame; the topmost
    // (last drawn) enabled button under the point wins.
    hitButton(buttons, x, y) {
      for (let i = buttons.length - 1; i >= 0; i--) {
        const b = buttons[i];
        if (!b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
      }
      return null;
    },
  };
}
