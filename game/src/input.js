// DUMPLING DUEL — keyboard input: held keys plus edge-triggered presses.
// Two players share one keyboard; a tiny virtual pad lets the CPU and the
// screenshot stager drive a fighter exactly like a human would.
export class Pad {
  constructor(keyMap) {
    this.map = keyMap;
    this.held = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
    this.pressed = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
  }
  // Feed a raw key event; returns true when the code belongs to this pad.
  feed(code, down) {
    for (const [action, key] of Object.entries(this.map)) {
      if (key !== code) continue;
      if (down && !this.held[action]) this.pressed[action] = true;
      this.held[action] = down;
      return true;
    }
    return false;
  }
  // Virtual input (CPU / staging) writes straight into the same fields.
  set(action, down) {
    if (down && !this.held[action]) this.pressed[action] = true;
    this.held[action] = down;
  }
  clearVirtual() {
    for (const k of Object.keys(this.held)) this.held[k] = false;
  }
  // Call once per frame after the game has read the pad: edges live one frame.
  endFrame() {
    for (const k of Object.keys(this.pressed)) this.pressed[k] = false;
  }
}

export class Input {
  constructor() {
    this.p1 = new Pad({ left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH' });
    this.p2 = new Pad({ left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', jab: 'KeyJ', kick: 'KeyK', special: 'KeyL' });
    this.anyPressed = null; // last pressed key code, for menus
    this.onKey = (event) => {
      if (event.repeat) return;
      const down = event.type === 'keydown';
      if (down) this.anyPressed = event.code;
      this.p1.feed(event.code, down);
      this.p2.feed(event.code, down);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    };
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
  }
  endFrame() {
    this.p1.endFrame();
    this.p2.endFrame();
    this.anyPressed = null;
  }
}
