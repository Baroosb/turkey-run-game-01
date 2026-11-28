# turkey-run-game-01

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Baroosb/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Baroosb/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**Gobble Run — The Great Thanksgiving Escape.** A 2D canvas chase game: you are Gobbles the turkey, and you are NOT on the menu.

Run 2,400 m from the barnyard, through the kitchen and the dining room, to the Freedom Gate — with the farmer right behind you the whole way. His gap closes every time you stumble and opens when you hide, boost or run clean, and at zero he lunges. Three hearts; lose them all and you're caught.

## How to play

- **Space / ↑ / W** — jump; press again mid-air to flap (up to twice)
- **↓ / S** — duck: under the hanging cleavers, and into bushes or under tables to hide — hidden, the farmer loses you and the gap reopens, but you run slower
- **P** — pause · **M** — mute · mouse/touch: tap to jump, buttons click

Dodge fences, hay bales and chairs by jumping; time the ovens (they flare on a cycle — the glow is the warning); wade mud only if you must, it slows you and he gains. Corn is points, golden corn heals, cranberries are a speed rush. From the kitchen on, he throws carving knives — watch for the wind-up.

## Run it

```sh
node serve.ts             # preview at http://localhost:8080
node main.ts              # the make.fun hand-in: copies game/ + screenshots/ to /output and writes dossier.json
```

The game is plain static files under `game/` — open `game/index.html` in a browser and it plays offline, no build step, no network. Sound and music are synthesized live with WebAudio; all art is drawn in code.

## Layout

- `game/index.html` + `game/style.css` — the page
- `game/src/config.js` — stages, tuning, palette
- `game/src/main.js` — boot and frame loop (plus the `?scene=` demo poses used for the screenshots)
- `game/src/input.js` — keyboard and pointer
- `game/src/audio.js` — WebAudio effects and the music loop
- `game/src/art.js` — every drawing: turkey, farmer, backdrops, obstacles
- `game/src/world.js` — the course builder (spawning, pickups, hiding places)
- `game/src/game.js` — states, physics, the farmer's pursuit, HUD and screens
- `vendor/makefun-game.ts` — the kit's dossier helper, unchanged

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=5hnf181h&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
