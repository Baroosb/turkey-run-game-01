// art.js — every drawing in Gobble Run, done in canvas vector shapes: the
// turkey and the farmer, the three stage backdrops (barnyard, kitchen,
// dining room) with parallax, the obstacles, the pickups and the Freedom
// Gate. No image files — the game's whole look is this file, in an autumn
// palette of pumpkin, cranberry, corn gold and barn red.

import { PALETTE, VIEW } from './config.js';

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, x, y, r, color) {
  ellipse(ctx, x, y, r, r, color);
}

function line(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/* ---------------- the turkey ---------------- */

export function drawTurkey(ctx, cx, bottom, opts = {}) {
  const duck = opts.duck ? 1 : 0;
  const phase = opts.runPhase || 0;
  const bodyY = bottom - 30 + duck * 12;
  const bodyRx = 34 + duck * 6;
  const bodyRy = 24 - duck * 5;

  // legs (animated while running on the ground)
  const legSwing = opts.grounded === false ? 6 : Math.sin(phase) * 9;
  line(ctx, cx - 6, bottom - 12, cx - 10 + legSwing, bottom, 4.5, '#e07b2a');
  line(ctx, cx + 10, bottom - 12, cx + 14 - legSwing, bottom, 4.5, '#e07b2a');

  // tail fan: five feathers fanned behind, autumn-tipped
  const fan = ['#8f4b1f', '#c1272d', '#e07b2a', '#f2a007', '#8f4b1f'];
  for (let i = 0; i < 5; i++) {
    const a = (-118 + i * 17) * (Math.PI / 180);
    const tx = cx - 26 + Math.cos(a) * 26;
    const ty = bodyY - 8 + Math.sin(a) * 26;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    ellipse(ctx, 0, 0, 8.5, 17, fan[i]);
    ellipse(ctx, 0, -8, 4.5, 8, '#5d3413');
    ctx.restore();
  }

  // body
  ellipse(ctx, cx, bodyY, bodyRx, bodyRy, '#a05a24');
  ellipse(ctx, cx + 6, bodyY + 5, bodyRx - 9, bodyRy - 7, '#bb7030');

  // wing (flaps when airborne)
  const wingLift = opts.grounded === false ? Math.sin((opts.flapPhase || 0) * 9) * 8 - 6 : 0;
  ctx.save();
  ctx.translate(cx - 2, bodyY + 2);
  ctx.rotate(0.25 + wingLift * 0.03);
  ellipse(ctx, 0, 0, 17, 10, '#7c421a');
  ellipse(ctx, -3, 1, 11, 6, '#96602c');
  ctx.restore();

  // neck and head
  const headX = cx + bodyRx - 2 + duck * 8;
  const headY = bodyY - bodyRy - 6 + duck * 10;
  line(ctx, cx + bodyRx - 12, bodyY - 8, headX - 4, headY + 6, 9, '#a05a24');
  circle(ctx, headX, headY, 12.5, '#b26a2e');
  // snood + wattle (the red bits that say "turkey")
  ellipse(ctx, headX + 9, headY + 4, 3.4, 7, PALETTE.red);
  ellipse(ctx, headX + 3, headY + 10, 4.4, 6, PALETTE.redDark);
  // beak and eye
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(headX + 10, headY - 2);
  ctx.lineTo(headX + 21, headY + 1.5);
  ctx.lineTo(headX + 10, headY + 5);
  ctx.closePath();
  ctx.fill();
  circle(ctx, headX + 4, headY - 3, 2.4, PALETTE.ink);
  circle(ctx, headX + 5, headY - 4, 0.9, '#fff');

  if (opts.hidden) {
    // leaves stuck on after a bush dive
    ellipse(ctx, cx - 8, bodyY - bodyRy - 2, 6, 3.4, PALETTE.green);
    ellipse(ctx, cx + 12, bodyY - 6, 5, 3, PALETTE.greenDark);
  }
}

/* ---------------- the farmer ---------------- */

export function drawFarmer(ctx, cx, bottom, opts = {}) {
  const phase = opts.runPhase || 0;
  const swing = opts.mode === 'search' ? 0 : Math.sin(phase) * 11;
  const lunge = opts.mode === 'lunge' ? 14 : 0;

  // legs in overalls, boots
  line(ctx, cx - 4, bottom - 44, cx - 8 - swing, bottom - 4, 9, '#31517d');
  line(ctx, cx + 8, bottom - 44, cx + 12 + swing, bottom - 4, 9, '#31517d');
  rect(ctx, cx - 15 - swing, bottom - 6, 13, 6, '#4a2f18');
  rect(ctx, cx + 5 + swing, bottom - 6, 13, 6, '#4a2f18');

  // torso: plaid shirt + overall bib
  rect(ctx, cx - 15 + lunge, bottom - 86, 32, 46, '#b3402f');
  rect(ctx, cx - 8 + lunge, bottom - 86, 17, 46, '#31517d');
  rect(ctx, cx - 15 + lunge, bottom - 66, 32, 5, '#8f2f23');

  // back arm pumping
  line(ctx, cx - 12 + lunge, bottom - 80, cx - 20 - swing * 0.7, bottom - 52, 7, '#b3402f');

  // front arm: holds the carving fork; raised high on the wind-up
  const handX = cx + 20 + lunge;
  const handY = opts.mode === 'windup' ? bottom - 108 : bottom - 58 + swing * 0.5;
  line(ctx, cx + 14 + lunge, bottom - 80, handX, handY, 7, '#b3402f');
  // fork / knife in hand
  if (opts.mode === 'windup' || opts.mode === 'lunge') {
    line(ctx, handX, handY, handX + 15, handY - 13, 4, '#cfd6da');
    line(ctx, handX + 15, handY - 13, handX + 24, handY - 10, 3, '#8d9aa0');
  } else {
    line(ctx, handX, handY, handX + 13, handY - 4, 3.5, '#cfd6da');
    line(ctx, handX + 13, handY - 4, handX + 13, handY - 13, 2.5, '#cfd6da');
    line(ctx, handX + 17, handY - 4, handX + 17, handY - 13, 2.5, '#cfd6da');
  }

  // head + hat
  circle(ctx, cx + 1 + lunge, bottom - 98, 13, '#e8b08a');
  rect(ctx, cx - 15 + lunge, bottom - 106, 33, 6, '#c9973f');
  rect(ctx, cx - 7 + lunge, bottom - 118, 18, 13, '#d9a441');
  // determined eyes
  circle(ctx, cx + 7 + lunge, bottom - 99, 1.8, PALETTE.ink);
  line(ctx, cx + 2 + lunge, bottom - 105, cx + 11 + lunge, bottom - 103, 2, PALETTE.ink);

  if (opts.mode === 'search') {
    ctx.fillStyle = PALETTE.paper;
    ctx.font = '900 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', cx + 4, bottom - 128);
  }
  if (opts.mode === 'windup') {
    ctx.fillStyle = PALETTE.red;
    ctx.font = '900 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', cx + 26, bottom - 122);
  }
}

/* ---------------- backdrops ---------------- */

export function drawBackdrop(ctx, stageIndex, scroll, t) {
  const W = VIEW.width;
  const H = VIEW.height;
  const g = VIEW.groundY;

  if (stageIndex === 0) {
    const grad = ctx.createLinearGradient(0, 0, 0, g);
    grad.addColorStop(0, '#ffd76e');
    grad.addColorStop(0.7, '#fb9c3c');
    grad.addColorStop(1, '#f28c28');
    rect(ctx, 0, 0, W, H, '#f28c28');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, g);
    circle(ctx, 836, 84, 48, 'rgba(255,230,140,0.35)');
    circle(ctx, 836, 84, 31, '#ffdf6b');
    circle(ctx, 836, 84, 24, '#ffe98a');
    // clouds and a skein of geese crossing the morning sky
    for (let i = 0; i < 5; i++) {
      const clx = ((i * 258 - (scroll * 0.08) % 1290) + 1290) % 1290 - 180;
      const cly = 52 + (i % 3) * 30;
      ellipse(ctx, clx, cly, 44, 13, 'rgba(255,246,229,0.75)');
      ellipse(ctx, clx + 30, cly + 4, 32, 10, 'rgba(255,246,229,0.6)');
      ellipse(ctx, clx - 32, cly + 5, 26, 9, 'rgba(255,246,229,0.55)');
    }
    ctx.strokeStyle = 'rgba(90,45,20,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 67 - (scroll * 0.22) % 1150) + 1150) % 1150 - 60;
      const by = 96 + (i % 3) * 26 + Math.sin(t * 2 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by);
      ctx.quadraticCurveTo(bx - 2, by - 5, bx, by);
      ctx.quadraticCurveTo(bx + 2, by - 5, bx + 7, by);
      ctx.stroke();
    }
    // far hills + autumn trees (slow parallax)
    ctx.fillStyle = '#e07b2a';
    ctx.beginPath();
    ctx.moveTo(0, g);
    for (let x = 0; x <= W; x += 60) ctx.lineTo(x, g - 66 - Math.sin((x + scroll * 0.15) * 0.012) * 22);
    ctx.lineTo(W, g);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const tx = ((i * 230 - (scroll * 0.3) % 1380) + 1380) % 1380 - 160;
      const ty = g - 118 - (i % 3) * 16;
      rect(ctx, tx, ty + 26, 7, 30, '#6e4520');
      circle(ctx, tx + 3, ty + 8, 27, i % 2 ? '#c1441e' : '#d97b29');
      circle(ctx, tx - 14, ty + 20, 18, '#e07b2a');
      circle(ctx, tx + 20, ty + 20, 18, '#b3402f');
    }
    // the barn (mid parallax) and fence line (near)
    const barnX = ((700 - (scroll * 0.5) % 1700) + 1700) % 1700 - 320;
    rect(ctx, barnX, g - 148, 128, 104, '#a52a21');
    ctx.fillStyle = '#7e1f18';
    ctx.beginPath();
    ctx.moveTo(barnX - 10, g - 148);
    ctx.lineTo(barnX + 64, g - 196);
    ctx.lineTo(barnX + 138, g - 148);
    ctx.closePath();
    ctx.fill();
    rect(ctx, barnX + 44, g - 96, 40, 52, '#5d3413');
    line(ctx, barnX + 44, g - 96, barnX + 84, g - 44, 4, '#3f2410');
    line(ctx, barnX + 84, g - 96, barnX + 44, g - 44, 4, '#3f2410');
    // a windmill turning slowly over the field (mid parallax, own period)
    const wmX = ((1150 - (scroll * 0.5) % 2350) + 2350) % 2350 - 240;
    if (wmX > -120 && wmX < W + 40) {
      ctx.strokeStyle = '#7e4a1e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(wmX - 20, g - 44);
      ctx.lineTo(wmX, g - 168);
      ctx.lineTo(wmX + 20, g - 44);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(wmX - 13, g - 92);
      ctx.lineTo(wmX + 13, g - 92);
      ctx.stroke();
      ctx.save();
      ctx.translate(wmX, g - 172);
      ctx.rotate(t * 0.35);
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 5;
      for (let b = 0; b < 4; b++) {
        ctx.save();
        ctx.rotate((b * Math.PI) / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -46);
        ctx.stroke();
        rect(ctx, -8, -48, 16, 20, 'rgba(255,246,229,0.85)');
        ctx.restore();
      }
      ctx.restore();
      circle(ctx, wmX, g - 172, 6, '#5d3413');
    }
    // the far fence line: faded and low, so it can never be mistaken for
    // the solid fence the turkey actually has to jump
    for (let i = 0; i < 9; i++) {
      const fx = ((i * 128 - (scroll * 0.85) % 1152) + 1152) % 1152 - 96;
      rect(ctx, fx, g - 27, 5, 27, 'rgba(140,92,40,0.45)');
    }
    rect(ctx, 0, g - 23, W, 3, 'rgba(140,92,40,0.45)');
    // pumpkin patch along the fence line (near parallax)
    for (let i = 0; i < 4; i++) {
      const px = ((i * 310 + 150 - (scroll * 0.85) % 1240) + 1240) % 1240 - 140;
      const pr = 13 + (i % 3) * 4;
      ellipse(ctx, px, g - 8, pr, pr * 0.78, '#e07b2a');
      ellipse(ctx, px, g - 8, pr * 0.55, pr * 0.72, '#eb8c3a');
      rect(ctx, px - 2, g - 8 - pr * 0.78 - 4, 4, 6, '#4e7a3a');
    }
    // hay bales resting in the field (mid parallax)
    for (let i = 0; i < 2; i++) {
      const hx = ((i * 690 + 420 - (scroll * 0.5) % 1380) + 1380) % 1380 - 160;
      circle(ctx, hx, g - 22, 23, '#e3ac3f');
      circle(ctx, hx, g - 22, 15, '#eec25e');
      circle(ctx, hx, g - 22, 7, '#e3ac3f');
    }
  } else if (stageIndex === 1) {
    rect(ctx, 0, 0, W, H, '#4e342e');
    // tiled wall
    ctx.fillStyle = '#6d4c41';
    ctx.fillRect(0, 0, W, g);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    for (let x = -((scroll * 0.4) % 64); x < W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, g); ctx.stroke();
    }
    for (let y = 0; y < g; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // the window first, in its own band: it ends well above the jar
    // shelves, and the pans and utensils hang IN FRONT of it
    const winX = ((420 - (scroll * 0.55) % 1500) + 1500) % 1500 - 260;
    rect(ctx, winX, 48, 120, 120, '#5d4037');
    rect(ctx, winX + 7, 55, 106, 106, '#ffe9a8');
    line(ctx, winX + 60, 55, winX + 60, 161, 6, '#5d4037');
    line(ctx, winX + 7, 108, winX + 113, 108, 6, '#5d4037');
    rect(ctx, winX - 6, 161, 132, 8, '#4e342e');
    // hanging pans (mid parallax)
    for (let i = 0; i < 7; i++) {
      const px = ((i * 190 - (scroll * 0.55) % 1330) + 1330) % 1330 - 140;
      line(ctx, px, 30, px, 58, 3, '#2d1c16');
      circle(ctx, px, 82, 21, '#8d9aa0');
      circle(ctx, px, 82, 15, '#aeb9be');
    }
    // a utensil rail: ladles, whisks and spatulas between the pans
    for (let i = 0; i < 5; i++) {
      const ux = ((i * 265 + 95 - (scroll * 0.55) % 1325) + 1325) % 1325 - 140;
      line(ctx, ux, 34, ux, 66, 3, '#2d1c16');
      if (i % 2 === 0) { ellipse(ctx, ux, 76, 7, 10, '#cfd6da'); }
      else { line(ctx, ux, 66, ux - 6, 84, 2.5, '#cfd6da'); line(ctx, ux, 66, ux + 6, 84, 2.5, '#cfd6da'); line(ctx, ux, 66, ux, 86, 2.5, '#cfd6da'); }
    }
    // a long shelf of preserving jars, in the band below the window
    for (let s = 0; s < 2; s++) {
      const shx = ((s * 760 + 240 - (scroll * 0.55) % 1520) + 1520) % 1520 - 200;
      rect(ctx, shx - 10, 252, 250, 7, '#2d1c16');
      for (let jn = 0; jn < 5; jn++) {
        const jx = shx + jn * 48;
        const jarC = ['#c1441e', '#e07b2a', '#7fae4c', '#f2a007', '#8f1d22'][jn];
        rect(ctx, jx, 224, 30, 28, jarC);
        rect(ctx, jx + 3, 216, 24, 8, '#8d9aa0');
        rect(ctx, jx + 4, 228, 7, 18, 'rgba(255,255,255,0.25)');
      }
    }
    // a rail of herb bundles, garlic strings and dried chillies filling
    // the wall band between the shelves and the counters
    for (let i = 0; i < 5; i++) {
      const hx2 = ((i * 270 + 60 - (scroll * 0.55) % 1350) + 1350) % 1350 - 140;
      line(ctx, hx2 - 26, 298, hx2 + 26, 298, 3, '#2d1c16');
      line(ctx, hx2, 298, hx2, 310, 2, '#2d1c16');
      if (i % 3 === 0) {
        ellipse(ctx, hx2, 326, 10, 15, '#4e7a3a');
        ellipse(ctx, hx2 - 8, 320, 7, 11, '#5d8a46');
        ellipse(ctx, hx2 + 8, 320, 7, 11, '#446e33');
      } else if (i % 3 === 1) {
        circle(ctx, hx2, 316, 6, '#eceff1');
        circle(ctx, hx2 - 2, 328, 5.5, '#e2e7ea');
        circle(ctx, hx2 + 2, 339, 5, '#eceff1');
      } else {
        ellipse(ctx, hx2 - 4, 322, 3.5, 10, '#c1272d');
        ellipse(ctx, hx2 + 5, 330, 3.5, 10, '#a51f24');
      }
    }
    // counter silhouettes (near), dressed with the tools of the trade
    for (let i = 0; i < 4; i++) {
      const cx0 = ((i * 340 - (scroll * 0.85) % 1360) + 1360) % 1360 - 200;
      rect(ctx, cx0, g - 66, 190, 66, '#3e2723');
      rect(ctx, cx0 - 6, g - 72, 202, 9, '#2d1c16');
      if (i % 2 === 0) {
        // chopping board + knife block + a pie cooling, pointedly turkey-free
        rect(ctx, cx0 + 18, g - 80, 52, 8, '#b5853f');
        rect(ctx, cx0 + 96, g - 92, 16, 20, '#5d3413');
        ellipse(ctx, cx0 + 152, g - 76, 21, 8, '#d9a441');
        ellipse(ctx, cx0 + 152, g - 79, 17, 6, '#e8bc66');
      } else {
        // stock pot with steam, and a stack of plates
        rect(ctx, cx0 + 30, g - 96, 40, 24, '#607d8b');
        rect(ctx, cx0 + 26, g - 100, 48, 6, '#455a64');
        ctx.strokeStyle = 'rgba(255,246,229,0.5)';
        ctx.lineWidth = 2.5;
        for (let st = 0; st < 2; st++) {
          ctx.beginPath();
          ctx.moveTo(cx0 + 42 + st * 14, g - 106);
          ctx.quadraticCurveTo(cx0 + 38 + st * 14, g - 118, cx0 + 44 + st * 14, g - 128);
          ctx.stroke();
        }
        for (let pl = 0; pl < 3; pl++) ellipse(ctx, cx0 + 140, g - 76 - pl * 6, 24, 5, '#eceff1');
      }
    }
  } else {
    rect(ctx, 0, 0, W, H, '#263238');
    // wallpaper with stripes
    ctx.fillStyle = '#37474f';
    ctx.fillRect(0, 0, W, g);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -((scroll * 0.4) % 46); x < W; x += 46) ctx.fillRect(x, 0, 20, g);
    // chandeliers
    for (let i = 0; i < 3; i++) {
      const cx0 = ((i * 430 - (scroll * 0.5) % 1290) + 1290) % 1290 - 160;
      line(ctx, cx0, 0, cx0, 44, 3, '#141c1f');
      for (let c = -2; c <= 2; c++) {
        const fx = cx0 + c * 22;
        const fy = 62 + Math.abs(c) * 5;
        circle(ctx, fx, fy, 5.5, '#ffca7a');
        circle(ctx, fx, fy - 2, 2.4, '#fff3b0');
      }
      rect(ctx, cx0 - 52, 66, 104, 4, '#141c1f');
    }
    // gilt-framed portraits on the wall — every one of them a turkey's ancestor
    for (let i = 0; i < 3; i++) {
      const fx0 = ((i * 470 + 130 - (scroll * 0.5) % 1410) + 1410) % 1410 - 200;
      rect(ctx, fx0, 118, 92, 112, '#8a6d2f');
      rect(ctx, fx0 + 6, 124, 80, 100, '#4a5d23');
      circle(ctx, fx0 + 46, 168, 17, '#b26a2e');
      ellipse(ctx, fx0 + 46, 198, 24, 15, '#a05a24');
      ellipse(ctx, fx0 + 28, 150, 12, 6, '#c1272d');
      ellipse(ctx, fx0 + 64, 150, 12, 6, '#e07b2a');
    }
    // long dining table silhouettes with serving domes (near)
    for (let i = 0; i < 3; i++) {
      const tx = ((i * 520 - (scroll * 0.85) % 1560) + 1560) % 1560 - 260;
      rect(ctx, tx, g - 58, 300, 10, '#241612');
      rect(ctx, tx + 16, g - 48, 10, 48, '#241612');
      rect(ctx, tx + 274, g - 48, 10, 48, '#241612');
      ctx.fillStyle = '#90a4ae';
      ctx.beginPath();
      ctx.arc(tx + 90, g - 58, 30, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(tx + 200, g - 58, 24, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#263238';
      // candlesticks with lit flames between the domes
      for (const cxd of [tx + 148, tx + 252]) {
        rect(ctx, cxd - 2, g - 84, 4, 26, '#c9973f');
        ellipse(ctx, cxd, g - 90, 4, 7, '#ffca7a');
        circle(ctx, cxd, g - 92, 2, '#fff3b0');
      }
      // the empty place setting at the head of the table, name card and all
      ellipse(ctx, tx + 34, g - 60, 15, 4, '#eceff1');
      rect(ctx, tx + 22, g - 74, 24, 10, '#fff6e5');
    }
  }

  // ground band + running line
  const stageGround = ['#8a5a2b', '#795548', '#5d4037'][stageIndex];
  const stageLine = ['#6e4520', '#4e342e', '#3e2723'][stageIndex];
  rect(ctx, 0, g, W, H - g, stageGround);
  rect(ctx, 0, g, W, 5, stageLine);
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let i = 0; i < 12; i++) {
    const dx = ((i * 97 - (scroll % 1164)) + 1164) % 1164 - 100;
    ctx.fillRect(dx, g + 22 + (i % 4) * 15, 30, 4);
  }
}

/* ---------------- obstacles & pickups ---------------- */

export function drawFence(ctx, x, groundY) {
  rect(ctx, x, groundY - 56, 8, 56, '#9c6b30');
  rect(ctx, x + 44, groundY - 56, 8, 56, '#9c6b30');
  rect(ctx, x - 4, groundY - 50, 64, 9, '#b5853f');
  rect(ctx, x - 4, groundY - 28, 64, 9, '#b5853f');
}

export function drawHayBale(ctx, x, groundY) {
  circle(ctx, x + 26, groundY - 24, 25, '#e3ac3f');
  circle(ctx, x + 26, groundY - 24, 18, '#eec25e');
  circle(ctx, x + 26, groundY - 24, 10, '#e3ac3f');
  ctx.strokeStyle = '#c78f27';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x + 26, groundY - 24, 21, 0.4, 2.4);
  ctx.stroke();
}

export function drawMud(ctx, x, groundY) {
  ellipse(ctx, x + 42, groundY + 3, 48, 8, '#4a2f18');
  ellipse(ctx, x + 30, groundY + 2, 22, 5, '#5d3d20');
  ellipse(ctx, x + 58, groundY + 4, 16, 4, '#5d3d20');
}

export function drawBush(ctx, x, groundY) {
  circle(ctx, x + 20, groundY - 18, 21, PALETTE.greenDark);
  circle(ctx, x + 46, groundY - 26, 26, PALETTE.green);
  circle(ctx, x + 72, groundY - 17, 20, PALETTE.greenDark);
  circle(ctx, x + 34, groundY - 30, 4, PALETTE.red);
  circle(ctx, x + 56, groundY - 38, 4, PALETTE.red);
  circle(ctx, x + 64, groundY - 22, 4, PALETTE.redDark);
}

export function drawOven(ctx, x, groundY, flame) {
  // flame: 0 idle, 1 warning glow, 2 full flame
  rect(ctx, x, groundY - 84, 76, 84, '#37474f');
  rect(ctx, x, groundY - 84, 76, 10, '#263238');
  rect(ctx, x + 10, groundY - 64, 56, 44, '#141c1f');
  if (flame === 1) {
    ellipse(ctx, x + 38, groundY - 34, 20, 13, 'rgba(255,120,30,0.55)');
  }
  if (flame === 2) {
    for (let i = 0; i < 5; i++) {
      const fx = x + 16 + i * 12;
      const fh = 34 + ((i * 37) % 17);
      ctx.fillStyle = i % 2 ? '#ff7b1c' : '#ffb703';
      ctx.beginPath();
      ctx.moveTo(fx - 8, groundY - 20);
      ctx.quadraticCurveTo(fx, groundY - 20 - fh, fx + 8, groundY - 20);
      ctx.closePath();
      ctx.fill();
    }
  }
  rect(ctx, x + 6, groundY - 96, 10, 12, '#263238');
  rect(ctx, x + 60, groundY - 96, 10, 12, '#263238');
  circle(ctx, x + 58, groundY - 76, 4, '#ffb703');
  circle(ctx, x + 68, groundY - 76, 4, PALETTE.red);
}

export function drawBladeStation(ctx, x, groundY) {
  // a chopping counter with a great cleaver hung at head height: duck!
  rect(ctx, x, groundY - 34, 96, 34, '#6d4c41');
  rect(ctx, x - 4, groundY - 40, 104, 8, '#4e342e');
  line(ctx, x + 48, 0 + (groundY - 178), x + 48, groundY - 96, 4, '#3a2a20');
  ctx.save();
  ctx.translate(x + 48, groundY - 88);
  ctx.rotate(0.5);
  rect(ctx, -5, -26, 10, 26, '#5d3413');
  ctx.fillStyle = '#cfd6da';
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(30, 4);
  ctx.lineTo(30, 30);
  ctx.lineTo(-4, 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.red;
  ctx.font = '900 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DUCK!', x + 48, groundY - 186);
}

export function drawTable(ctx, x, groundY) {
  rect(ctx, x, groundY - 62, 120, 9, '#4e342e');
  rect(ctx, x + 8, groundY - 53, 8, 53, '#3e2723');
  rect(ctx, x + 104, groundY - 53, 8, 53, '#3e2723');
  // tablecloth to hide under
  ctx.fillStyle = '#eceff1';
  ctx.beginPath();
  ctx.moveTo(x + 2, groundY - 60);
  ctx.lineTo(x + 118, groundY - 60);
  ctx.lineTo(x + 112, groundY - 6);
  ctx.quadraticCurveTo(x + 60, groundY + 4, x + 8, groundY - 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(193,39,45,0.75)';
  ctx.fillRect(x + 2, groundY - 60, 116, 7);
}

export function drawChair(ctx, x, groundY) {
  rect(ctx, x + 4, groundY - 78, 8, 78, '#4e342e');
  rect(ctx, x + 4, groundY - 78, 44, 8, '#4e342e');
  rect(ctx, x + 4, groundY - 52, 44, 7, '#4e342e');
  rect(ctx, x, groundY - 34, 54, 8, '#5d4037');
  rect(ctx, x + 4, groundY - 26, 7, 26, '#4e342e');
  rect(ctx, x + 44, groundY - 26, 7, 26, '#4e342e');
}

export function drawCorn(ctx, x, y, golden) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.28);
  ellipse(ctx, 0, 0, 8, 15, golden ? '#ffd700' : '#f6c945');
  ctx.strokeStyle = golden ? '#d9a400' : '#d9a92c';
  ctx.lineWidth = 1.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(i * 4.5, -12); ctx.lineTo(i * 4.5, 12); ctx.stroke();
  }
  for (let rI = -1; rI <= 1; rI++) {
    ctx.beginPath(); ctx.moveTo(-6.5, rI * 6); ctx.lineTo(6.5, rI * 6); ctx.stroke();
  }
  ctx.restore();
  // husk leaves
  ctx.fillStyle = PALETTE.green;
  ctx.beginPath();
  ctx.moveTo(x - 3, y + 10);
  ctx.quadraticCurveTo(x - 13, y + 20, x - 4, y + 22);
  ctx.quadraticCurveTo(x, y + 16, x + 2, y + 11);
  ctx.closePath();
  ctx.fill();
}

export function drawCranberry(ctx, x, y, t) {
  const bob = Math.sin(t * 5) * 2;
  circle(ctx, x, y + bob, 10, '#c1272d');
  circle(ctx, x - 3, y - 3 + bob, 3.4, '#e56b6f');
  line(ctx, x, y - 9 + bob, x + 4, y - 15 + bob, 2.5, PALETTE.greenDark);
  ellipse(ctx, x + 7, y - 14 + bob, 5, 2.6, PALETTE.green);
}

export function drawFreedomGate(ctx, x, groundY) {
  // the broken fence gap at the tree line: morning light beyond
  const grad = ctx.createLinearGradient(0, groundY - 240, 0, groundY);
  grad.addColorStop(0, '#fff3b0');
  grad.addColorStop(1, '#ffd76e');
  ctx.fillStyle = grad;
  ctx.fillRect(x - 8, groundY - 240, 150, 240);
  rect(ctx, x - 16, groundY - 210, 10, 210, '#6e4520');
  rect(ctx, x + 148, groundY - 210, 10, 210, '#6e4520');
  rect(ctx, x - 22, groundY - 216, 186, 10, '#8a5a2b');
  ctx.fillStyle = PALETTE.redDark;
  ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FREEDOM →', x + 71, groundY - 226);
  circle(ctx, x + 30, groundY - 190, 22, '#7fae4c');
  circle(ctx, x + 116, groundY - 196, 26, '#67913a');
}
