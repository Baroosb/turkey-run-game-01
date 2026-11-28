// config.js — Gobble Run's tuning table: the stages of the escape, the
// physics, the farmer's pursuit model and the autumn palette. Everything the
// other files need to agree on lives here, so balancing the game means
// editing this one file.

export const VIEW = { width: 960, height: 540, groundY: 452 };
export const TURKEY_X = 216; // the turkey's fixed screen position; the world scrolls past
export const ESCAPE_DISTANCE = 2400; // metres to the Freedom Gate

export const STAGES = [
  {
    name: 'The Barnyard',
    until: 800,
    sky: ['#f7b733', '#fc4a1a'],
    hill: '#d97b29',
    ground: '#8a5a2b',
    groundLine: '#6e4520',
    speedFactor: 1.0,
    knifeEvery: 0, // the farmer does not throw knives in the yard yet
  },
  {
    name: 'The Kitchen',
    until: 1600,
    sky: ['#5d4037', '#3e2723'],
    hill: '#4e342e',
    ground: '#795548',
    groundLine: '#4e342e',
    speedFactor: 1.12,
    knifeEvery: 3.4, // seconds between thrown carving knives
  },
  {
    name: 'The Dining Room',
    until: 2400,
    sky: ['#37474f', '#263238'],
    hill: '#455a64',
    ground: '#5d4037',
    groundLine: '#3e2723',
    speedFactor: 1.24,
    knifeEvery: 2.6,
  },
];

export const TUNING = {
  baseSpeed: 305, // px per second at the start of the run
  speedRamp: 0.45, // extra speed fraction by the final metre
  gravity: 2150,
  jumpVelocity: 835,
  flapVelocity: 620,
  maxFlaps: 2,
  startHearts: 3,
  startGap: 26, // metres of head start on the farmer
  maxGap: 60,
  hitGapLoss: 10, // metres the farmer gains when the turkey stumbles
  mudGapLoss: 3.5,
  hiddenGapGain: 6.5, // metres per second regained while hidden from him
  boostGapGain: 4,
  boostSeconds: 2.5,
  invincibleSeconds: 1.3,
  catchGap: 2, // at or below this, he lunges and the run is over
};

export const SCORES = {
  corn: 25,
  goldenCorn: 100,
  cranberry: 40,
  nearMiss: 10,
  metre: 1,
};

export const PALETTE = {
  ink: '#2b1a12',
  paper: '#fff6e5',
  cream: '#ffe9bd',
  red: '#c1272d',
  redDark: '#8f1d22',
  gold: '#f2a007',
  leaf: '#e07b2a',
  green: '#4e7a3a',
  greenDark: '#33511f',
};
