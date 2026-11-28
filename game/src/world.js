// world.js — Gobble Run's course builder: it decides what appears ahead of
// the turkey — fences, hay bales and mud in the barnyard; ovens, chopping
// stations and tables in the kitchen; chairs and tables in the dining room —
// plus the corn and cranberries worth grabbing, and a hiding place often
// enough that ducking into cover is always a real choice. Spawning is driven
// by a seeded RNG so the demo scenes render the same course every time.

import { STAGES } from './config.js';

export const PX_PER_METER = 24;

/** The stage a course position belongs to, by its distance along the run. */
function stageIndexForX(x) {
  const m = x / PX_PER_METER;
  for (let i = 0; i < STAGES.length; i++) if (m < STAGES[i].until) return i;
  return STAGES.length - 1;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// width of each obstacle type in px (hit tests live in game.js)
export const WIDTHS = {
  fence: 56, hay: 52, mud: 96, bush: 92, oven: 76,
  blade: 96, table: 120, chair: 54, corn: 22, golden: 22, cranberry: 22,
};

const STAGE_OBSTACLES = [
  ['fence', 'hay', 'fence', 'hay', 'mud'],
  ['oven', 'blade', 'oven', 'chair', 'blade'],
  ['chair', 'blade', 'oven', 'chair', 'blade'],
];

const STAGE_HIDES = ['bush', 'table', 'table'];

export class World {
  constructor(seed = 20261126) {
    this.rng = mulberry32(seed);
    this.stageOverride = null; // the title parade pins this to the barnyard
    this.reset();
  }

  reset() {
    this.entities = [];
    this.nextSpawnX = 1050; // first obstacle a comfortable run from the start
    this.lastHideX = 500;
    this.gateSpawned = false;
  }

  /** The entity list, pruned and extended to cover the screen ahead. */
  update(scroll, stageIndex, distanceM, escapePx) {
    this.entities = this.entities.filter((e) => e.x + (WIDTHS[e.type] || 60) > scroll - 260);
    while (this.nextSpawnX < scroll + 1250) {
      this.spawnAt(this.nextSpawnX, stageIndex, distanceM);
    }
    if (!this.gateSpawned && escapePx < scroll + 1400) {
      this.entities.push({ type: 'gate', x: escapePx, t: 0 });
      this.gateSpawned = true;
    }
  }

  spawnAt(x, stageIndex, distanceM) {
    const rng = this.rng;
    // an obstacle belongs to the stage it STANDS in, not the stage the
    // turkey is in when it spawns (spawning runs ~50 m ahead of the turkey,
    // so the passed stageIndex lags one stage behind near the borders)
    stageIndex = this.stageOverride ?? stageIndexForX(x);
    const difficulty = Math.min(1, distanceM / 2400);

    // a hiding place at least every ~650 px of course
    if (x - this.lastHideX > 640) {
      this.entities.push({ type: STAGE_HIDES[stageIndex], x, t: 0 });
      this.lastHideX = x;
      this.nextSpawnX = x + 300 + rng() * 120;
      return;
    }

    const table = STAGE_OBSTACLES[stageIndex];
    const type = table[Math.floor(rng() * table.length)];
    this.entities.push({ type, x, t: rng() * 2, flameClock: rng() * 2.4 });
    let width = WIDTHS[type];

    // sometimes a second jump right after the first, once the run warms up
    if ((type === 'fence' || type === 'hay' || type === 'chair') && difficulty > 0.25 && rng() < 0.35) {
      const second = { type, x: x + width + 118, t: 0 };
      this.entities.push(second);
      width += 118 + WIDTHS[type];
    }

    // pickups in the breathing room after an obstacle: a corn arc to jump
    // through, or a cranberry on the ground
    const roll = rng();
    if (roll < 0.42) {
      const baseX = x + width + 90;
      const airy = rng() < 0.55;
      for (let i = 0; i < 3; i++) {
        this.entities.push({
          type: rng() < 0.06 ? 'golden' : 'corn',
          x: baseX + i * 44,
          t: 0,
          airY: airy ? Math.sin((i / 2) * Math.PI) * 74 : 0,
        });
      }
    } else if (roll < 0.55) {
      this.entities.push({ type: 'cranberry', x: x + width + 110, t: 0 });
    }

    const gap = 430 - difficulty * 130 + rng() * 190;
    this.nextSpawnX = x + width + gap;
  }
}
