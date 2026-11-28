// input.js — keyboard and pointer input for Gobble Run.
//
// The game polls `keys` for held controls (ducking) and drains `pressed` for
// one-shot actions (jumping, starting, restarting), so a key tapped between
// frames is never lost. Pointer taps are queued the same way, with their
// canvas coordinates, so the title and end screens can offer clickable
// buttons while the run itself treats a tap as a jump.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.taps = [];
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyS'].includes(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.taps.push({
        x: ((event.clientX - rect.left) / rect.width) * canvas.width,
        y: ((event.clientY - rect.top) / rect.height) * canvas.height,
      });
    });
  }

  /** True once per physical press of any of the given codes. */
  wasPressed(...codes) {
    return codes.some((code) => this.pressed.has(code));
  }

  isDown(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  /** Take all queued pointer taps (in canvas coordinates). */
  drainTaps() {
    const taps = this.taps;
    this.taps = [];
    return taps;
  }

  /** Call at the end of each frame so presses last exactly one frame. */
  endFrame() {
    this.pressed.clear();
  }
}
