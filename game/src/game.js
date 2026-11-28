// game.js — Gobble Run itself: the state machine (title, running, paused,
// caught, escaped), the turkey's physics, the farmer's pursuit, collisions,
// pickups, thrown knives, the HUD and the screens. The turkey runs from the
// barnyard through the kitchen and the dining room to the Freedom Gate at
// 2,400 m; the farmer's gap closes when the turkey stumbles and opens when
// it hides, boosts or runs clean.

import { ESCAPE_DISTANCE, PALETTE, SCORES, STAGES, TUNING, TURKEY_X, VIEW } from './config.js';
import * as art from './art.js';
import { PX_PER_METER, WIDTHS, World } from './world.js';

const GROUND = VIEW.groundY;

function stageIndexAt(distanceM) {
  for (let i = 0; i < STAGES.length; i++) if (distanceM < STAGES[i].until) return i;
  return STAGES.length - 1;
}

function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

/** Draw fn with the canvas scaled about the anchor point (x, y). */
function withScale(ctx, x, y, s, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-x, -y);
  fn();
  ctx.restore();
}

export class Game {
  constructor(canvas, input, sound) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.sound = sound;
    this.state = 'title';
    this.t = 0;
    this.best = 0;
    this.buttons = [];
    this.world = new World();
    this.resetRun(20261126);
    this.state = 'title';
  }

  resetRun(seed) {
    this.world = new World(seed);
    this.scroll = 0;
    this.score = 0;
    this.cornEaten = 0;
    this.hearts = TUNING.startHearts;
    this.gap = TUNING.startGap;
    this.turkey = { height: 0, vy: 0, grounded: true, flaps: 0, ducking: false, invincibleT: 0, runPhase: 0, hidden: false, inMud: false };
    this.knives = [];
    this.knifeTimer = 4;
    this.windupT = 0;
    this.jumpBufferT = 0;
    this.boostT = 0;
    this.popups = [];
    this.particles = [];
    this.bannerT = 0;
    this.bannerText = '';
    this.runTime = 0;
    this.endReason = '';
    this.stageIndex = 0;
    this.spottedPlayed = false;
    this.frozen = false;
  }

  startRun(seed = (Date.now() % 100000) + 7) {
    this.resetRun(seed);
    this.state = 'playing';
    this.banner(STAGES[0].name + ' — RUN!');
    this.sound.startMusic();
  }

  banner(text) {
    this.bannerText = text;
    this.bannerT = 2.1;
  }

  /** Leave the ground: the one jump every input path shares. */
  jump() {
    const tk = this.turkey;
    tk.vy = TUNING.jumpVelocity;
    tk.grounded = false;
    tk.flaps = 0;
    this.sound.jump();
    this.burst(TURKEY_X - 10, GROUND - 2, ['#c9a06a', '#a97c46'], 5, 90);
  }

  popup(x, y, text, color = PALETTE.paper) {
    this.popups.push({ x, y, text, color, t: 0 });
  }

  burst(x, y, colors, n = 10, spread = 190) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * spread;
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        t: 0, life: 0.5 + Math.random() * 0.5,
        color: colors[i % colors.length], size: 2.5 + Math.random() * 3.5,
      });
    }
  }

  /* ---------------- update ---------------- */

  update(dt) {
    if (this.frozen) return; // a posed demo scene: render only, never advance
    this.t += dt;
    if (this.input.wasPressed('KeyM')) this.sound.toggleMute(); // mute works in every state

    if (this.state === 'title') {
      this.scroll += 26 * dt; // a slow parade behind the title
      // an endless parade: the gate is pushed forever out of reach so it
      // can never drift into the title backdrop, and the course stays
      // barnyard-flavoured no matter how long the parade runs
      this.world.stageOverride = 0;
      this.world.update(this.scroll, 0, this.scroll / PX_PER_METER, Number.MAX_SAFE_INTEGER);
      this.turkey.runPhase += dt * 9;
      this.handleMenuInput();
      return;
    }
    if (this.state === 'caught' || this.state === 'escaped') {
      if (this.bannerT > 0) this.bannerT -= dt;
      this.updatePopupsAndParticles(dt); // the last popup finishes its float
      this.handleMenuInput();
      return;
    }
    if (this.state === 'paused') {
      if (this.input.wasPressed('KeyP', 'Escape')) this.state = 'playing';
      this.handleMenuInput();
      return;
    }
    if (this.input.wasPressed('KeyP', 'Escape')) {
      this.state = 'paused';
      return;
    }

    if (this.bannerT > 0) this.bannerT -= dt;
    this.updatePopupsAndParticles(dt);
    this.runTime += dt;
    const tk = this.turkey;
    const distanceM = this.scroll / PX_PER_METER;

    // stage changes
    const stage = stageIndexAt(distanceM);
    if (stage !== this.stageIndex) {
      this.stageIndex = stage;
      this.banner(stage === 1 ? 'THE KITCHEN — mind the ovens!' : 'THE DINING ROOM — almost there!');
      this.sound.stageClear();
    }
    const stageDef = STAGES[this.stageIndex];

    // where is cover, where is mud (checked against last frame's entities)
    const turkeyFront = this.scroll + TURKEY_X + 26;
    const turkeyBack = this.scroll + TURKEY_X - 26;
    let inHideZone = false;
    let inMud = false;
    for (const e of this.world.entities) {
      if (e.type === 'bush' || e.type === 'table') {
        if (turkeyFront > e.x + 14 && turkeyBack < e.x + WIDTHS[e.type] - 14) inHideZone = true;
      }
      if (e.type === 'mud' && tk.grounded) {
        if (turkeyFront > e.x + 8 && turkeyBack < e.x + WIDTHS.mud - 8) inMud = true;
      }
    }
    if (inMud && !tk.inMud) {
      this.gap = Math.max(0, this.gap - TUNING.mudGapLoss);
      this.popup(TURKEY_X, GROUND - 120, 'MUD! He gains…', '#ffd9a0');
      this.sound.splash();
    }
    tk.inMud = inMud;

    // controls
    const wantDuck = this.input.isDown('ArrowDown', 'KeyS');
    tk.ducking = wantDuck && tk.grounded;
    // consume pointer taps here: menus drain them in other states, but in
    // play an undrained tap would read as a fresh jump press every frame
    const tapped = this.input.taps.length > 0;
    if (tapped) this.input.taps.length = 0;
    if (this.jumpBufferT > 0) this.jumpBufferT -= dt;
    if (this.input.wasPressed('ArrowUp', 'KeyW', 'Space') || tapped) {
      if (tk.grounded) {
        this.jump();
      } else if (tk.flaps < TUNING.maxFlaps) {
        tk.vy = TUNING.flapVelocity;
        tk.flaps++;
        this.sound.flap();
        this.burst(TURKEY_X - 16, GROUND - tk.height - 26, ['#fff6e5', '#e8dcc0'], 4, 70);
      } else {
        // no flaps left: remember the press briefly, so a tap a fraction
        // before landing still becomes a jump instead of being lost
        this.jumpBufferT = 0.12;
      }
    }
    if (!tk.grounded && wantDuck) tk.vy -= 2600 * dt; // dive

    // physics
    if (!tk.grounded) {
      tk.height += tk.vy * dt;
      tk.vy -= TUNING.gravity * dt;
      if (tk.height <= 0) {
        tk.height = 0;
        tk.vy = 0;
        tk.grounded = true;
        this.burst(TURKEY_X, GROUND - 2, ['#c9a06a'], 6, 80);
        if (this.jumpBufferT > 0) {
          this.jumpBufferT = 0;
          this.jump();
        }
      }
    }
    tk.runPhase += dt * (tk.grounded ? 13 : 3);
    if (tk.invincibleT > 0) tk.invincibleT -= dt;

    // hiding: ducking under cover the farmer cannot see into
    tk.hidden = tk.ducking && inHideZone;
    if (tk.hidden && this.boostT <= 0) { /* cover is safety, not speed */ }

    // speed of the world
    let speed = TUNING.baseSpeed * (1 + TUNING.speedRamp * (distanceM / ESCAPE_DISTANCE)) * stageDef.speedFactor;
    if (this.boostT > 0) { speed *= 1.45; this.boostT -= dt; }
    if (tk.hidden) speed *= 0.55;
    if (inMud) speed *= 0.62;
    this.scroll += speed * dt;
    this.score += (speed * dt / PX_PER_METER) * SCORES.metre;

    // the farmer's pursuit
    if (tk.hidden) {
      this.gap += TUNING.hiddenGapGain * dt;
      if (Math.random() < dt * 2) this.popup(TURKEY_X + 30, GROUND - 130, 'he lost you…', '#b7e3a8');
    } else if (this.boostT > 0) {
      this.gap += TUNING.boostGapGain * dt;
    } else {
      // a slow squeeze only: a clean run must always outlast the farmer —
      // the real threats are stumbles, mud and knives, with hiding and
      // cranberries as the recovery, never an invisible timer
      this.gap -= (0.03 + this.stageIndex * 0.03) * dt;
    }
    this.gap = Math.min(TUNING.maxGap, this.gap);
    if (this.gap < 10 && !this.spottedPlayed) { this.sound.spotted(); this.spottedPlayed = true; }
    if (this.gap > 16) this.spottedPlayed = false;

    // world + entities (the gate is placed a turkey-width early so it
    // visually reaches the turkey exactly at the 2,400 m mark)
    this.world.update(this.scroll, this.stageIndex, distanceM, ESCAPE_DISTANCE * PX_PER_METER - TURKEY_X);
    this.updateOvens(dt);
    this.updateEntities();
    this.updateKnives(dt, stageDef);

    // endings
    if (this.gap <= TUNING.catchGap) return this.endRun('caught', 'He ran you down');
    if (this.scroll / PX_PER_METER >= ESCAPE_DISTANCE) return this.endRun('escaped', '');
  }

  updateOvens(dt) {
    for (const e of this.world.entities) {
      if (e.type === 'oven') e.flameClock = (e.flameClock + dt) % 3.2;
    }
  }

  ovenFlame(e) {
    const c = e.flameClock;
    return c < 1.7 ? 0 : c < 2.2 ? 1 : 2;
  }

  updateEntities() {
    const tk = this.turkey;
    const top = GROUND - tk.height - (tk.ducking ? 62 : 88);
    const bottom = GROUND - tk.height;
    const left = TURKEY_X - 24;
    const right = TURKEY_X + 28;

    for (const e of this.world.entities) {
      const ex = e.x - this.scroll;
      const w = WIDTHS[e.type] || 40;
      if (ex + w < left - 30 || ex > right + 30) {
        // near-miss bookkeeping happens on the pass, below
        if (!e.passed && ex + w < left - 30) {
          e.passed = true;
          if (e.wasThreat && !e.hitDone) {
            this.score += SCORES.nearMiss;
            this.popup(TURKEY_X + 16, GROUND - 140, 'CLOSE! +' + SCORES.nearMiss, '#ffe9bd');
          }
        }
        continue;
      }

      if (e.type === 'corn' || e.type === 'golden' || e.type === 'cranberry') {
        const cy = GROUND - 30 - (e.airY || 0);
        if (!e.taken && Math.abs(ex + 11 - TURKEY_X) < 42 && Math.abs(cy - (bottom - 34)) < 52) {
          e.taken = true;
          this.collect(e.type, ex);
        }
        continue;
      }

      if (e.type === 'bush' || e.type === 'table' || e.type === 'mud' || e.type === 'gate') continue;

      // solid obstacles
      e.wasThreat = true;
      let hit = false;
      if (e.type === 'fence') hit = bottom > GROUND - 46;
      else if (e.type === 'hay') hit = bottom > GROUND - 40;
      else if (e.type === 'chair') hit = bottom > GROUND - 66;
      else if (e.type === 'oven') {
        hit = bottom > GROUND - 74 || (this.ovenFlame(e) === 2 && bottom > GROUND - 118);
      } else if (e.type === 'blade') {
        // the cleaver hangs ~70 px above the ground: a standing or jumping
        // turkey (88 px tall) meets it, a ducking one (62 px) slips under
        hit = GROUND - top > 70;
      }
      if (hit && !e.hitDone) {
        e.hitDone = true;
        this.hitTurkey(e.type === 'oven' ? 'Singed by the oven!' : 'You stumbled!');
      }
    }
  }

  collect(type, screenX) {
    if (type === 'corn') {
      this.score += SCORES.corn;
      this.cornEaten++;
      this.popup(screenX, GROUND - 120, '+' + SCORES.corn, '#ffe9bd');
      this.sound.corn();
    } else if (type === 'golden') {
      this.score += SCORES.goldenCorn;
      this.cornEaten++;
      if (this.hearts < TUNING.startHearts) this.hearts++;
      this.popup(screenX, GROUND - 120, 'GOLDEN! +' + SCORES.goldenCorn, '#ffd700');
      this.sound.golden();
    } else if (type === 'cranberry') {
      this.score += SCORES.cranberry;
      this.boostT = TUNING.boostSeconds;
      this.popup(screenX, GROUND - 120, 'CRANBERRY RUSH!', '#ff9d9d');
      this.sound.boost();
    }
    this.burst(screenX + 10, GROUND - 40, ['#f6c945', '#fff6e5'], 6, 110);
  }

  hitTurkey(why) {
    const tk = this.turkey;
    if (tk.invincibleT > 0 || this.state !== 'playing') return;
    this.hearts--;
    this.gap = Math.max(0, this.gap - TUNING.hitGapLoss);
    tk.invincibleT = TUNING.invincibleSeconds;
    this.popup(TURKEY_X, GROUND - 150, why, '#ff9d9d');
    this.burst(TURKEY_X, GROUND - tk.height - 40, ['#a05a24', '#8f4b1f', '#fff6e5'], 12, 210);
    this.sound.hit();
    if (this.hearts <= 0) this.endRun('caught', 'Knocked out cold');
  }

  updateKnives(dt, stageDef) {
    // thrown carving knives, stages 2 and 3 — only while the farmer is at
    // least partly on screen, so a knife never flies in from nowhere
    if (stageDef.knifeEvery > 0 && this.gap < 36 && this.state === 'playing') {
      if (this.windupT > 0) {
        this.windupT -= dt;
        if (this.windupT <= 0) {
          const fx = TURKEY_X - this.gap * 9 + 26;
          // the knife flies at a standing turkey's chest height (70 px):
          // ducking slips under it, a real jump clears it, standing still
          // does not — the same read as the hanging cleaver
          this.knives.push({
            x: fx, y: GROUND - 108, t: 0, dur: 0.78,
            fromX: fx, fromY: GROUND - 108,
            toX: TURKEY_X + 6, toY: GROUND - 70,
          });
          this.sound.knifeThrow();
        }
      } else {
        this.knifeTimer -= dt;
        if (this.knifeTimer <= 0) {
          this.knifeTimer = stageDef.knifeEvery * (0.8 + Math.random() * 0.5);
          this.windupT = 0.45;
          this.sound.spotted();
        }
      }
    }
    for (const k of this.knives) {
      k.t += dt;
      const p = Math.min(1, k.t / k.dur);
      k.x = k.fromX + (k.toX - k.fromX) * p;
      k.y = k.fromY + (k.toY - k.fromY) * p - Math.sin(p * Math.PI) * 64;
      const kTop = GROUND - this.turkey.height - (this.turkey.ducking ? 62 : 88);
      const kBottom = GROUND - this.turkey.height;
      if (!k.hitDone && p > 0.82 && Math.abs(k.x - TURKEY_X) < 30 && k.y > kTop + 4 && k.y < kBottom - 4) {
        k.hitDone = true;
        this.hitTurkey('Carving knife!');
      }
    }
    this.knives = this.knives.filter((k) => k.t < k.dur + 0.1);
  }

  farmerMode() {
    if (this.state === 'caught') return 'lunge';
    if (this.windupT > 0) return 'windup';
    if (this.turkey.hidden) return 'search';
    return 'chase';
  }

  endRun(state, reason) {
    if (this.state === 'caught' || this.state === 'escaped') return; // one ending only
    this.state = state;
    this.endReason = reason;
    this.knives = []; // no frozen knives hanging over the end screen
    this.windupT = 0;
    this.best = Math.max(this.best, Math.floor(this.score));
    this.sound.stopMusic();
    if (state === 'caught') this.sound.caught();
    else this.sound.escaped();
  }

  updatePopupsAndParticles(dt) {
    for (const p of this.popups) { p.t += dt; p.y -= 34 * dt; }
    this.popups = this.popups.filter((p) => p.t < 0.95);
    for (const p of this.particles) {
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);
  }

  handleMenuInput() {
    const taps = this.input.drainTaps();
    for (const tap of taps) {
      for (const b of this.buttons) {
        if (tap.x >= b.x && tap.x <= b.x + b.w && tap.y >= b.y && tap.y <= b.y + b.h) this.activate(b.id);
      }
    }
    if (this.state === 'title' && this.input.wasPressed('Enter', 'Space')) this.activate('start');
    else if ((this.state === 'caught' || this.state === 'escaped') && this.input.wasPressed('KeyR', 'Enter', 'Space')) this.activate('restart');
    else if (this.state === 'paused' && this.input.wasPressed('Enter')) this.activate('resume');
  }

  activate(id) {
    this.sound.unlock();
    if (id === 'start' || id === 'restart') this.startRun();
    else if (id === 'resume') this.state = 'playing';
    else if (id === 'mute') this.sound.toggleMute();
  }

  /* ---------------- render ---------------- */

  render() {
    const ctx = this.ctx;
    const tk = this.turkey;
    this.buttons = [];

    art.drawBackdrop(ctx, this.state === 'title' ? 0 : this.stageIndex, this.scroll, this.t);

    // contact shadows first, so everything stands ON the ground
    for (const e of this.world.entities) {
      const x = e.x - this.scroll;
      if (x < -180 || x > VIEW.width + 60) continue;
      const wdt = { fence: 62, hay: 56, oven: 76, blade: 64, chair: 46, bush: 92, table: 104, gate: 120 }[e.type];
      if (wdt) {
        ctx.fillStyle = 'rgba(30,15,5,0.26)';
        ctx.beginPath(); ctx.ellipse(x + wdt / 2, GROUND + 6, wdt * 0.46, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      } else if ((e.type === 'corn' || e.type === 'golden' || e.type === 'cranberry') && !e.taken) {
        ctx.fillStyle = 'rgba(30,15,5,0.15)';
        ctx.beginPath(); ctx.ellipse(x + 11, GROUND + 5, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // entities
    for (const e of this.world.entities) {
      const x = e.x - this.scroll;
      if (x < -180 || x > VIEW.width + 60) continue;
      if (e.type === 'mud') art.drawMud(ctx, x, GROUND);
      else if (e.type === 'gate') art.drawFreedomGate(ctx, x, GROUND);
      else if (e.type === 'fence') art.drawFence(ctx, x, GROUND);
      else if (e.type === 'hay') art.drawHayBale(ctx, x, GROUND);
      else if (e.type === 'oven') art.drawOven(ctx, x, GROUND, this.ovenFlame(e));
      else if (e.type === 'blade') art.drawBladeStation(ctx, x, GROUND);
      else if (e.type === 'chair') art.drawChair(ctx, x, GROUND);
      else if (e.type === 'bush') art.drawBush(ctx, x, GROUND);
      else if (e.type === 'table') art.drawTable(ctx, x, GROUND);
      else if ((e.type === 'corn' || e.type === 'golden') && !e.taken) art.drawCorn(ctx, x + 11, GROUND - 30 - (e.airY || 0), e.type === 'golden');
      else if (e.type === 'cranberry' && !e.taken) art.drawCranberry(ctx, x + 11, GROUND - 26, this.t + e.x);
    }

    // knives in flight
    for (const k of this.knives) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.t * 14);
      ctx.fillStyle = '#cfd6da';
      ctx.fillRect(-13, -3, 20, 6);
      ctx.fillStyle = '#5d3413';
      ctx.fillRect(7, -2.5, 9, 5);
      ctx.restore();
    }

    // the farmer (drawn behind the turkey when close)
    const farmerX = TURKEY_X - this.gap * 9;
    if (farmerX > -110 && this.state !== 'title') {
      ctx.fillStyle = 'rgba(30,15,5,0.28)';
      ctx.beginPath(); ctx.ellipse(farmerX, GROUND + 6, 32, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      withScale(ctx, farmerX, GROUND, 1.3, () =>
        art.drawFarmer(ctx, farmerX, GROUND, { runPhase: tk.runPhase * 1.15, mode: this.farmerMode() }));
    }

    // cranberry-rush speed streaks behind the turkey
    if (this.boostT > 0 && this.state === 'playing') {
      ctx.strokeStyle = 'rgba(255,246,229,0.5)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      for (let s = 0; s < 5; s++) {
        const sy = GROUND - tk.height - 18 - s * 17;
        const len = 34 + ((s * 53) % 40);
        const sx = TURKEY_X - 52 - ((this.t * 620 + s * 90) % 46);
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }

    // the turkey (blink while invincible)
    const blinkOff = tk.invincibleT > 0 && Math.floor(this.t * 14) % 2 === 0;
    if (this.state === 'title') {
      // the chase posed either side of the title panel: the farmer winds up
      // his fork on the left, Gobbles is already running off the right edge
      ctx.fillStyle = 'rgba(30,15,5,0.28)';
      ctx.beginPath(); ctx.ellipse(84, GROUND + 6, 34, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(872, GROUND + 6, 40, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      withScale(ctx, 84, GROUND, 1.25, () =>
        art.drawFarmer(ctx, 84, GROUND, { runPhase: this.t * 9, mode: 'windup' }));
      withScale(ctx, 872, GROUND, 1.5, () =>
        art.drawTurkey(ctx, 872, GROUND, { grounded: true, runPhase: this.t * 9 }));
    } else if (!blinkOff) {
      // a contact shadow that shrinks and fades as he leaves the ground
      const hFrac = Math.min(1, tk.height / 190);
      ctx.fillStyle = `rgba(30,15,5,${0.30 - hFrac * 0.14})`;
      ctx.beginPath(); ctx.ellipse(TURKEY_X, GROUND + 6, 37 - hFrac * 11, 6 - hFrac * 2, 0, 0, Math.PI * 2); ctx.fill();
      // a warm rim light so the brown body pops off brown backdrops
      ctx.save();
      ctx.shadowColor = 'rgba(255,238,190,0.8)';
      ctx.shadowBlur = 13;
      withScale(ctx, TURKEY_X, GROUND - tk.height, 1.4, () =>
        art.drawTurkey(ctx, TURKEY_X, GROUND - tk.height, {
          duck: tk.ducking, grounded: tk.grounded, runPhase: tk.runPhase,
          flapPhase: this.t, hidden: tk.hidden,
        }));
      ctx.restore();
    }
    if (tk.hidden) {
      // the cover drawn over him sells the hiding
      art.drawBush(ctx, TURKEY_X - 52, GROUND + 2);
      ctx.fillStyle = PALETTE.paper;
      ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDDEN', TURKEY_X, GROUND - 108);
    }

    // particles + popups
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size, p.size * 0.62, p.t * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const p of this.popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.t);
      ctx.font = '900 17px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(43,26,18,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    // a soft vignette to give the frame depth
    const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.86);
    vg.addColorStop(0, 'rgba(24,10,2,0)');
    vg.addColorStop(1, 'rgba(24,10,2,0.20)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    if (this.state === 'playing' || this.state === 'paused') this.drawHud();
    if (this.bannerT > 0 && this.state === 'playing') this.drawBanner();
    if (this.state === 'title') this.drawTitle();
    if (this.state === 'paused') this.drawPause();
    if (this.state === 'caught') this.drawEnd(false);
    if (this.state === 'escaped') this.drawEnd(true);
  }

  drawHud() {
    const ctx = this.ctx;
    const distanceM = Math.floor(this.scroll / PX_PER_METER);

    // top strip
    ctx.fillStyle = 'rgba(43,26,18,0.85)';
    ctx.fillRect(0, 0, VIEW.width, 58);

    // score chip + corn counter, left
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('SCORE ' + fmt(this.score), 16, 32);
    ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(STAGES[this.stageIndex].name.toUpperCase(), 16, 51);
    art.drawCorn(ctx, 190, 40, false);
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '900 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('× ' + this.cornEaten, 204, 46);

    // journey progress, centre: one segment per stage, ticks at the stage
    // gates, a turkey dot riding the fill and a flag at the Freedom Gate
    const px0 = VIEW.width / 2 - 150, pw = 300;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(fmt(distanceM) + ' m / ' + fmt(ESCAPE_DISTANCE) + ' m', VIEW.width / 2, 26);
    ctx.fillStyle = 'rgba(255,246,229,0.22)';
    this.rr(px0, 36, pw, 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    const fillW = pw * Math.min(1, distanceM / ESCAPE_DISTANCE);
    if (fillW > 2) { this.rr(px0, 36, fillW, 10, 5); ctx.fill(); }
    ctx.fillStyle = 'rgba(43,26,18,0.65)';
    for (let s = 1; s < STAGES.length; s++) {
      const tx = px0 + pw * (STAGES[s - 1].until / ESCAPE_DISTANCE);
      ctx.fillRect(tx - 1, 34, 2, 14);
    }
    // the flag at the gate
    ctx.fillStyle = PALETTE.paper;
    ctx.fillRect(px0 + pw + 5, 24, 3, 22);
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.moveTo(px0 + pw + 8, 24); ctx.lineTo(px0 + pw + 22, 29); ctx.lineTo(px0 + pw + 8, 34);
    ctx.closePath(); ctx.fill();
    // the turkey dot
    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath(); ctx.arc(px0 + fillW, 41, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a05a24';
    ctx.beginPath(); ctx.arc(px0 + fillW, 41, 4.2, 0, Math.PI * 2); ctx.fill();

    // hearts, right
    for (let i = 0; i < TUNING.startHearts; i++) {
      this.drawHeart(VIEW.width - 118 + i * 36, 16, i < this.hearts);
    }

    // farmer gap meter on its own dark chip, so the label and bar stay
    // readable over any backdrop (and hanging pans can't collide with it)
    const danger = this.gap < 10;
    ctx.fillStyle = 'rgba(43,26,18,0.55)';
    this.rr(8, 62, 322, 34, 10);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = '900 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = danger ? '#ff6b6b' : '#ffd9a0';
    ctx.fillText('FARMER', 16, 84);
    ctx.fillStyle = 'rgba(43,26,18,0.7)';
    this.rr(84, 71, 232, 15, 7.5);
    ctx.fill();
    const frac = Math.min(1, this.gap / TUNING.maxGap);
    ctx.fillStyle = danger ? PALETTE.red : frac < 0.35 ? PALETTE.gold : PALETTE.green;
    if (frac > 0.02) { this.rr(86, 73, 228 * frac, 11, 5.5); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,246,229,0.35)';
    ctx.lineWidth = 1.5;
    this.rr(84, 71, 232, 15, 7.5);
    ctx.stroke();
    if (danger) {
      ctx.textAlign = 'center';
      ctx.font = '900 19px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = PALETTE.red;
      ctx.fillText("HE'S RIGHT BEHIND YOU!", VIEW.width / 2, 88);
      ctx.strokeStyle = `rgba(193,39,45,${0.35 + Math.sin(this.t * 10) * 0.2})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, VIEW.width - 10, VIEW.height - 10);
    }
    if (this.boostT > 0) {
      this.chip(VIEW.width - 92, 66, 'CRANBERRY RUSH!', '900 14px "Trebuchet MS", Verdana, sans-serif', '#fff6e5', 'rgba(193,39,45,0.88)');
    }

    // bottom action bar: the controls as a permanent visual strip, the
    // way the top entries carry their ability bar in every screenshot
    ctx.fillStyle = 'rgba(43,26,18,0.85)';
    ctx.fillRect(0, VIEW.height - 30, VIEW.width, 30);
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '700 12.5px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE / TAP — jump & flap', VIEW.width / 2 - 267, VIEW.height - 11);
    ctx.fillText('↓ — duck & hide', VIEW.width / 2 - 89, VIEW.height - 11);
    ctx.fillText('P — pause', VIEW.width / 2 + 89, VIEW.height - 11);
    ctx.fillText('M — mute', VIEW.width / 2 + 267, VIEW.height - 11);
  }

  drawHeart(x, y, full) {
    const ctx = this.ctx;
    ctx.fillStyle = full ? PALETTE.red : 'rgba(255,246,229,0.22)';
    ctx.beginPath();
    ctx.moveTo(x + 11, y + 19);
    ctx.bezierCurveTo(x - 4, y + 6, x + 3, y - 5, x + 11, y + 4);
    ctx.bezierCurveTo(x + 19, y - 5, x + 26, y + 6, x + 11, y + 19);
    ctx.fill();
  }

  drawBanner() {
    const ctx = this.ctx;
    const a = Math.min(1, this.bannerT / 0.45, (2.1 - this.bannerT) / 0.35);
    ctx.globalAlpha = Math.max(0, Math.min(1, a));
    ctx.textAlign = 'center';
    ctx.font = '900 38px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(this.bannerText).width;
    // a ribbon behind the words, with notched tails
    const bw = tw + 72, bx = VIEW.width / 2 - bw / 2, by = 108, bh = 62;
    ctx.fillStyle = PALETTE.redDark;
    ctx.beginPath();
    ctx.moveTo(bx - 22, by + 12); ctx.lineTo(bx, by + 12); ctx.lineTo(bx, by + bh - 12); ctx.lineTo(bx - 22, by + bh - 12); ctx.lineTo(bx - 10, by + bh / 2);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + bw + 22, by + 12); ctx.lineTo(bx + bw, by + 12); ctx.lineTo(bx + bw, by + bh - 12); ctx.lineTo(bx + bw + 22, by + bh - 12); ctx.lineTo(bx + bw + 10, by + bh / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.red;
    this.rr(bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    this.rr(bx, by, bw, bh, 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText(this.bannerText, VIEW.width / 2, by + 44);
    ctx.globalAlpha = 1;
  }

  /** Rounded-rect path (falls back to a plain rect on old engines). */
  rr(x, y, w, h, r) {
    const ctx = this.ctx;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }

  panel(x, y, w, h, fill) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(20,12,8,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.save();
    ctx.shadowColor = 'rgba(20,10,4,0.45)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = fill;
    this.rr(x, y, w, h, 18);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    this.rr(x, y, w, h, 18);
    ctx.stroke();
  }

  button(id, x, y, w, h, label, primary = true) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = 'rgba(20,10,4,0.4)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = primary ? PALETTE.red : PALETTE.paper;
    this.rr(x, y, w, h, h / 2);
    ctx.fill();
    ctx.restore();
    if (primary) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      this.rr(x + 3, y + h - 12, w - 6, 9, 4.5);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    this.rr(x, y, w, h, h / 2);
    ctx.stroke();
    ctx.fillStyle = primary ? PALETTE.paper : PALETTE.ink;
    ctx.font = '900 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 7);
    this.buttons.push({ id, x, y, w, h });
  }

  /** A small rounded chip with centred text; returns its width. */
  chip(cx, y, text, font, fg, bg) {
    const ctx = this.ctx;
    ctx.font = font;
    const w = ctx.measureText(text).width + 26;
    ctx.fillStyle = bg;
    this.rr(cx - w / 2, y, w, 27, 13.5);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, y + 19);
    return w;
  }

  drawTitle() {
    const ctx = this.ctx;
    this.panel(180, 62, 600, 416, 'rgba(255,246,229,0.96)');
    ctx.textAlign = 'center';
    // the logo: a gold drop-shadow under a deep-red wordmark
    ctx.font = '900 66px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('GOBBLE RUN', VIEW.width / 2 + 3, 152);
    ctx.fillStyle = PALETTE.redDark;
    ctx.fillText('GOBBLE RUN', VIEW.width / 2, 148);
    // subtitle on a red ribbon
    ctx.fillStyle = PALETTE.red;
    this.rr(VIEW.width / 2 - 205, 164, 410, 30, 15);
    ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '900 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('THE GREAT THANKSGIVING ESCAPE', VIEW.width / 2, 185);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '600 16.5px "Trebuchet MS", Verdana, sans-serif';
    const lines = [
      'Thanksgiving morning. The farmer has sharpened his fork,',
      'the oven is lit, and Gobbles the turkey is NOT on the menu.',
      'Run 2,400 m to the Freedom Gate — jump, duck, hide, survive.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 222 + i * 23));
    // control chips
    const chipFont = '700 13.5px "Trebuchet MS", Verdana, sans-serif';
    this.chip(VIEW.width / 2 - 205, 316, 'SPACE / TAP — jump & flap', chipFont, PALETTE.ink, 'rgba(242,160,7,0.35)');
    this.chip(VIEW.width / 2, 316, '↓ — duck & hide', chipFont, PALETTE.ink, 'rgba(78,122,58,0.30)');
    this.chip(VIEW.width / 2 + 205, 316, 'P — pause · M — mute', chipFont, PALETTE.ink, 'rgba(193,39,45,0.22)');
    // a soft pulse behind the start button
    const pulse = 0.5 + Math.sin(this.t * 4) * 0.5;
    ctx.save();
    ctx.shadowColor = `rgba(193,39,45,${0.35 + pulse * 0.35})`;
    ctx.shadowBlur = 18 + pulse * 14;
    ctx.fillStyle = PALETTE.red;
    this.rr(VIEW.width / 2 - 110, 374, 220, 52, 26);
    ctx.fill();
    ctx.restore();
    this.button('start', VIEW.width / 2 - 110, 374, 220, 52, 'START RUNNING');
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(this.best > 0 ? 'Best score so far: ' + fmt(this.best) : 'Tip: corn is points, cranberries are speed, golden corn heals.', VIEW.width / 2, 446);
    // the scope line, the way the top entries footer their menus
    ctx.fillStyle = 'rgba(43,26,18,0.72)';
    ctx.font = '600 12.5px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('3 stages · 2,400 m · fences, cleavers, knives & ovens · corn, golden corn & cranberries · 3 hearts', VIEW.width / 2, 468);
  }

  drawPause() {
    const ctx = this.ctx;
    this.panel(330, 190, 300, 150, 'rgba(255,246,229,0.97)');
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '900 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 244);
    this.button('resume', VIEW.width / 2 - 80, 268, 160, 44, 'RESUME');
  }

  drawEnd(escaped) {
    const ctx = this.ctx;
    const distanceM = Math.floor(this.scroll / PX_PER_METER);
    this.panel(215, 96, 530, 348, 'rgba(255,246,229,0.97)');
    ctx.textAlign = 'center';
    ctx.fillStyle = escaped ? PALETTE.greenDark : PALETTE.redDark;
    ctx.font = '900 52px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(escaped ? 'YOU ESCAPED!' : 'CAUGHT!', VIEW.width / 2, 168);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
    if (escaped) {
      ctx.fillText('Through the Freedom Gate and into the woods —', VIEW.width / 2, 204);
      ctx.fillText('Gobbles lives to see another November.', VIEW.width / 2, 228);
    } else {
      ctx.fillText(this.endReason + ' at ' + fmt(distanceM) + ' m.', VIEW.width / 2, 204);
      ctx.fillText('So close to freedom. The oven stays empty tonight…', VIEW.width / 2, 228);
      ctx.fillText('well, emptier.', VIEW.width / 2, 250);
    }
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    const statsY = escaped ? 262 : 284;
    ctx.fillText('SCORE  ' + fmt(this.score), VIEW.width / 2, statsY);
    // the run's numbers as three stat chips
    const chipFont = '700 14.5px "Trebuchet MS", Verdana, sans-serif';
    this.chip(VIEW.width / 2 - 168, statsY + 14, 'DISTANCE  ' + fmt(distanceM) + ' m', chipFont, PALETTE.ink, 'rgba(242,160,7,0.35)');
    this.chip(VIEW.width / 2, statsY + 14, 'CORN  ' + this.cornEaten, chipFont, PALETTE.ink, 'rgba(78,122,58,0.30)');
    this.chip(VIEW.width / 2 + 168, statsY + 14, 'TIME  ' + this.runTime.toFixed(1) + ' s', chipFont, PALETTE.ink, 'rgba(193,39,45,0.20)');
    if (Math.floor(this.score) >= this.best && this.best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('★ NEW BEST ★', VIEW.width / 2, statsY + 62);
    }
    this.button('restart', VIEW.width / 2 - 100, 356, 200, 50, 'RUN AGAIN');
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 13.5px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('or press R', VIEW.width / 2, 428);
  }

  /* ---------------- demo scenes (screenshots) ---------------- */

  /** Pose a deterministic scene so the maker can screenshot the game. */
  setupScene(name) {
    if (name === 'title') {
      this.state = 'title';
      // freeze the parade at a composed scroll: the windmill is out of
      // frame and the barn hides behind the panel, so nothing crosses
      // the posed farmer or turkey
      this.scroll = 3400;
      this.world.update(this.scroll, 0, this.scroll / PX_PER_METER, ESCAPE_DISTANCE * PX_PER_METER);
      this.frozen = true;
      return;
    }
    this.startRun(7);
    this.sound.stopMusic();
    this.bannerT = 0;
    if (name === 'farm') {
      // a course seed whose layout lets the barn, a jump and a corn arc
      // share one frame (seed 7's course never deals that hand)
      this.world = new World(30);
      this.scroll = 300 * PX_PER_METER;
      this.world.update(this.scroll, 0, 300, ESCAPE_DISTANCE * PX_PER_METER);
      this.aimAtObstacle(['fence', 'hay']);
      // hunt for the best-composed frame, not the first acceptable one:
      // score every candidate scroll on barn, obstacle, clean silhouettes
      // and the windmill, then keep the winner (the first-match hunt kept
      // settling for frames with a tree behind the turkey's head)
      let bestScore = -1;
      let bestScroll = this.scroll;
      for (let tries = 0; tries < 6000; tries++) {
        const barnX = ((700 - (this.scroll * 0.5) % 1700) + 1700) % 1700 - 320;
        const obstacle = this.world.entities.some(
          (e) => ['fence', 'hay'].includes(e.type) && e.x - this.scroll > TURKEY_X + 90 && e.x - this.scroll < TURKEY_X + 330,
        );
        const farmerClear = !this.world.entities.some(
          (e) => e.type === 'hay' && e.x - this.scroll > 45 && e.x - this.scroll < 175,
        );
        // a tree blocks only if its canopy span (tx-32..tx+47) meets the
        // turkey's silhouette (TURKEY_X-58..+62) — the wider window used
        // before exceeded the trees' 230px spacing, so no frame ever
        // qualified and the hunt silently kept its starting scroll
        let treeClear = true;
        for (let i = 0; i < 6; i++) {
          const tx = ((i * 230 - (this.scroll * 0.3) % 1380) + 1380) % 1380 - 160;
          if (tx + 47 > TURKEY_X - 58 && tx - 32 < TURKEY_X + 62) treeClear = false;
        }
        let baleClear = true;
        for (let i = 0; i < 2; i++) {
          const hx = ((i * 690 + 420 - (this.scroll * 0.5) % 1380) + 1380) % 1380 - 160;
          if (hx > -10 && hx < 190) baleClear = false;
        }
        const wmX = ((1150 - (this.scroll * 0.5) % 2350) + 2350) % 2350 - 240;
        // and no canopy behind the farmer's head either
        let farmerTreeClear = true;
        for (let i = 0; i < 6; i++) {
          const tx = ((i * 230 - (this.scroll * 0.3) % 1380) + 1380) % 1380 - 160;
          if (tx + 47 > 40 && tx - 32 < 180) farmerTreeClear = false;
        }
        let s = 0;
        if (barnX > 380 && barnX < 640) s += 3;
        if (obstacle) s += 3;
        if (treeClear) s += 2;
        if (farmerClear) s += 1;
        if (baleClear) s += 1;
        if (farmerTreeClear) s += 1;
        if (wmX > 480 && wmX < 900) s += 1;
        // a tree behind the turkey's head disqualifies the frame outright
        if (treeClear && s > bestScore) { bestScore = s; bestScroll = this.scroll; }
        if (s >= 11) break;
        this.scroll += 13;
        this.world.update(this.scroll, 0, this.scroll / PX_PER_METER, ESCAPE_DISTANCE * PX_PER_METER);
      }
      // rebuild the world fresh at the winning scroll: generation is
      // forward-only, so rewinding the hunted world prunes the stage
      this.world = new World(30);
      this.scroll = bestScroll;
      this.world.update(this.scroll, 0, this.scroll / PX_PER_METER, ESCAPE_DISTANCE * PX_PER_METER);
      this.turkey.height = 64;
      this.turkey.vy = 130;
      this.turkey.grounded = false;
      this.gap = 15;
      this.score = 3125;
      this.cornEaten = 9;
      // stills need life: a score popup and a feather-dust trail, posed
      this.popups.push({ x: TURKEY_X + 185, y: GROUND - 168, text: '+100', color: '#ffe66d', t: 0.3 });
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: TURKEY_X - 64 + (i * 29) % 80, y: GROUND - 26 - (i * 31) % 84,
          vx: 0, vy: 0, t: 0.25, life: 1.2, size: 2.5 + (i % 3),
          color: i % 2 ? '#fff6e5' : '#e07b2a',
        });
      }
      this.frozen = true;
    } else if (name === 'kitchen') {
      this.scroll = 1010 * PX_PER_METER;
      this.stageIndex = 1;
      this.world.update(this.scroll, 1, 1010, ESCAPE_DISTANCE * PX_PER_METER);
      this.aimAtObstacle(['oven']);
      // slide until the lit window is in frame behind the flaming oven,
      // with no table under the turkey (he reads as standing in a tub)
      for (let tries = 0; tries < 200; tries++) {
        const winX = ((420 - (this.scroll * 0.55) % 1500) + 1500) % 1500 - 260;
        const ovenAhead = this.world.entities.some(
          (e) => e.type === 'oven' && e.x - this.scroll > TURKEY_X + 60 && e.x - this.scroll < TURKEY_X + 320,
        );
        const tableClear = !this.world.entities.some(
          (e) => e.type === 'table' && e.x - this.scroll > TURKEY_X - 110 && e.x - this.scroll < TURKEY_X + 60,
        );
        if (winX > 60 && winX < 640 && ovenAhead && tableClear) break;
        this.scroll += 43;
        this.world.update(this.scroll, 1, this.scroll / PX_PER_METER, ESCAPE_DISTANCE * PX_PER_METER);
      }
      // guarantee it: cut any table whose cloth (120 wide) would touch
      // the turkey's silhouette — the v3.5 shot caught one at the very
      // edge of the old, narrower filter range
      this.world.entities = this.world.entities.filter(
        (e) => !(e.type === 'table' && e.x - this.scroll > TURKEY_X - 185 && e.x - this.scroll < TURKEY_X + 70),
      );
      const oven = this.world.entities.find((e) => Math.abs(e.x - this.scroll - TURKEY_X - 190) < 200 && e.type === 'oven');
      if (oven) oven.flameClock = 2.6; // full flame
      this.gap = 11;
      this.score = 8640;
      this.cornEaten = 21;
      this.hearts = 2;
      // a score popup over the turkey, sparks off the oven
      this.popups.push({ x: TURKEY_X + 120, y: GROUND - 178, text: '+100', color: '#ffe66d', t: 0.3 });
      for (let i = 0; i < 8; i++) {
        this.particles.push({
          x: TURKEY_X + 168 + (i * 17) % 44, y: GROUND - 44 - (i * 23) % 52,
          vx: 0, vy: 0, t: 0.25, life: 1.2, size: 2 + (i % 3),
          color: i % 2 ? '#ffd94d' : '#fb9c3c',
        });
      }
      this.frozen = true;
    } else if (name === 'caught') {
      // the end comes late, under the dining-room chandeliers
      this.scroll = 1900 * PX_PER_METER;
      this.stageIndex = 2;
      this.score = 7930;
      this.cornEaten = 26;
      this.runTime = 132.5;
      this.gap = 2;
      this.endRun('caught', 'He ran you down');
    } else if (name === 'escaped') {
      this.scroll = ESCAPE_DISTANCE * PX_PER_METER;
      this.stageIndex = 2;
      this.score = 9850;
      this.cornEaten = 33;
      this.runTime = 151.2;
      this.endRun('escaped', '');
    }
    this.state = name === 'caught' ? 'caught' : name === 'escaped' ? 'escaped' : 'playing';
    if (this.state === 'playing') this.sound.stopMusic();
  }

  /** Slide the scroll so a wanted obstacle sits just ahead of the turkey. */
  aimAtObstacle(types) {
    for (let tries = 0; tries < 40; tries++) {
      const found = this.world.entities.find(
        (e) => types.includes(e.type) && e.x - this.scroll > TURKEY_X + 105 && e.x - this.scroll < TURKEY_X + 245,
      );
      if (found) return;
      this.scroll += 130;
      this.world.update(this.scroll, this.stageIndex, this.scroll / PX_PER_METER, ESCAPE_DISTANCE * PX_PER_METER);
    }
  }
}
