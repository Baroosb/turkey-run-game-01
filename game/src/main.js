// main.js — Gobble Run's boot: canvas, input, sound and the frame loop.
// A `?scene=` query (title, farm, kitchen, caught, escaped) poses a fixed
// scene instead of starting at the title — the maker uses it to take the
// hand-in screenshots; players just open the page and play.

import { SoundBank } from './audio.js';
import { Game } from './game.js';
import { Input } from './input.js';

const canvas = document.getElementById('game');
const input = new Input(canvas);
const sound = new SoundBank();
const game = new Game(canvas, input, sound);

// sound may only start after a gesture; the first key or tap unlocks it
const unlock = () => {
  sound.unlock();
  if (game.state === 'playing') sound.startMusic();
};
window.addEventListener('keydown', unlock, { once: false });
canvas.addEventListener('pointerdown', unlock);

const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) game.setupScene(scene);

// switching away mid-run pauses the game instead of letting it run blind
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.state = 'paused';
});

// a fixed simulation step (1/60 s) under a variable render rate: the same
// run plays out identically at 30, 60 or 120 Hz, a stalled frame can never
// teleport the turkey through an obstacle, and a key press is held until
// the first step that can consume it, so presses are never lost between
// renders
const STEP = 1 / 60;
let last = performance.now();
let acc = 0;
function frame(now) {
  let raw = (now - last) / 1000;
  last = now;
  if (raw > 0.25) raw = 0.25; // a long stall advances at most a quarter second
  acc += raw;
  let stepped = false;
  while (acc >= STEP) {
    game.update(STEP);
    acc -= STEP;
    if (!stepped) {
      input.endFrame(); // the press belonged to the first step that saw it
      stepped = true;
    }
  }
  game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
