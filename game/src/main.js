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

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.render();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
