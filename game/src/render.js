// Everything the eye sees, drawn as canvas shapes: the night office desk, the two
// fighters, their projectiles and sparks, the health bars and the banners. No image, font
// or sound file is loaded; the only text is drawn with the system font. The screen shake
// offset is a sine of the frame number, so a frozen screenshot scene stays frozen.

import { ARENA, FIGHTER, FONT, GROUND_Y, MOVES, ROUND, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const STICKY_COLORS = ['#ffd23e', '#7fb0ff', '#ff8a70', '#a8e6a1', '#e6a8d7', '#fff3c4'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStage(ctx, state) {
  // Night office wall.
  const wall = ctx.createLinearGradient(0, 0, 0, 470);
  wall.addColorStop(0, '#252c4d');
  wall.addColorStop(1, '#171c33');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, VIEW.width, 470);

  // Window with a crescent moon, left.
  ctx.fillStyle = '#10142a';
  ctx.fillRect(70, 60, 220, 180);
  ctx.strokeStyle = '#3a4470';
  ctx.lineWidth = 6;
  ctx.strokeRect(70, 60, 220, 180);
  ctx.beginPath();
  ctx.moveTo(180, 60);
  ctx.lineTo(180, 240);
  ctx.moveTo(70, 150);
  ctx.lineTo(290, 150);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(140, 115, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10142a';
  ctx.beginPath();
  ctx.arc(152, 108, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8ecff';
  for (const [sx, sy] of [[250, 90], [265, 200], [110, 210], [230, 130]]) {
    ctx.fillRect(sx, sy, 3, 3);
  }

  // Corkboard with six sticky notes, right.
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(880, 70, 230, 170);
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 5;
  ctx.strokeRect(880, 70, 230, 170);
  for (let i = 0; i < 6; i += 1) {
    const nx = 895 + (i % 3) * 72;
    const ny = 85 + Math.floor(i / 3) * 80;
    ctx.fillStyle = STICKY_COLORS[i];
    ctx.fillRect(nx, ny, 58, 58);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    for (let line = 0; line < 3; line += 1) {
      ctx.beginPath();
      ctx.moveTo(nx + 8, ny + 16 + line * 12);
      ctx.lineTo(nx + 50, ny + 16 + line * 12);
      ctx.stroke();
    }
  }

  // Wooden desk slab.
  const wood = ctx.createLinearGradient(0, 470, 0, VIEW.height);
  wood.addColorStop(0, '#7a5230');
  wood.addColorStop(1, '#5d3d22');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 470, VIEW.width, VIEW.height - 470);
  ctx.fillStyle = '#8a5f38';
  ctx.fillRect(0, 470, VIEW.width, 5);

  // A big ruled paper sheet on the desk.
  ctx.fillStyle = '#f4f1e6';
  ctx.fillRect(340, 492, 500, 116);
  ctx.strokeStyle = '#b8c4e0';
  ctx.lineWidth = 1;
  for (let y = 510; y < 608; y += 16) {
    ctx.beginPath();
    ctx.moveTo(340, y);
    ctx.lineTo(840, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#e07a7a';
  ctx.beginPath();
  ctx.moveTo(372, 492);
  ctx.lineTo(372, 608);
  ctx.stroke();

  // A pencil at the left edge and a green mug on the right.
  ctx.save();
  ctx.translate(120, 505);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(0, 0, 90, 9);
  ctx.fillStyle = '#2e2a26';
  ctx.beginPath();
  ctx.moveTo(90, 0);
  ctx.lineTo(102, 4.5);
  ctx.lineTo(90, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8a70';
  ctx.fillRect(-8, 0, 8, 9);
  ctx.restore();
  ctx.fillStyle = '#3f7d4e';
  roundRect(ctx, 1000, 428, 54, 46, 6);
  ctx.fill();
  ctx.strokeStyle = '#3f7d4e';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(1062, 451, 12, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // Warm lamplight over the middle of the desk.
  const lamp = ctx.createRadialGradient(590, 210, 40, 590, 210, 420);
  lamp.addColorStop(0, 'rgba(255, 214, 130, 0.16)');
  lamp.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  void state;
}

/** The attack pose: how far the arm or lever has swung, and whether to draw a glint. */
function attackPose(fighter) {
  if (fighter.state !== 'attack' || fighter.attack === null) return { swing: 0, lunge: 0, glint: false };
  const move = MOVES[fighter.attack];
  const total = move.startup + move.active + move.recovery;
  const f = fighter.stateFrame;
  const active = f >= move.startup && f < move.startup + move.active;
  if (fighter.attack === 'light') {
    return { swing: active ? -0.55 : f < move.startup ? -0.1 - (f / move.startup) * 0.25 : -0.3, lunge: active ? 9 : 0, glint: false };
  }
  if (fighter.attack === 'heavy') {
    return { swing: f < move.startup ? 0.1 + (f / move.startup) * 0.3 : active ? -0.7 : -0.4, lunge: active ? 12 : 0, glint: false };
  }
  return { swing: active ? -0.35 : -0.15, lunge: 0, glint: active };
}

function drawFighterFigure(ctx, fighter) {
  const def = fighter.def;
  const pose = attackPose(fighter);
  const ko = fighter.state === 'ko';
  const win = fighter.state === 'win';
  const guarding = fighter.state === 'guard';
  const bounce = win ? -Math.abs(Math.sin((fighter.stateFrame + 20) * 0.12)) * 16 : 0;
  const heightAbove = GROUND_Y - fighter.y;

  // Contact shadow, shrinking as the fighter rises.
  const shadowScale = Math.max(0.35, 1 - heightAbove / 320);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(fighter.x, GROUND_Y + 8, 34 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(fighter.x, fighter.y + bounce);
  ctx.scale(fighter.facing, guarding ? 0.82 : 1);
  if (ko) ctx.rotate(-1.32);
  else if (fighter.state === 'hitstun') ctx.rotate(-0.08 * fighter.facing);
  else if (fighter.state === 'dash') ctx.rotate(0.12);
  else if (fighter.state === 'air') ctx.rotate(0.05);

  if (fighter.def.key === 'stapler') drawStapler(ctx, def, pose, ko);
  else drawHolePunch(ctx, def, pose, ko);
  ctx.restore();

  // Guard bubble.
  if (guarding) {
    ctx.strokeStyle = 'rgba(127,176,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fighter.x, fighter.y - 54, 46, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
    ctx.fillStyle = 'rgba(127,176,255,0.12)';
    ctx.beginPath();
    ctx.arc(fighter.x, fighter.y - 54, 46, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.fill();
  }

  // Circling stars over a knocked-out fighter.
  if (ko) {
    const t = fighter.stateFrame * 0.12;
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 3; i += 1) {
      const a = t + (i * Math.PI * 2) / 3;
      const sx = fighter.x + Math.cos(a) * 26;
      const sy = fighter.y - 96 + Math.sin(a) * 8;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // White flash on a fresh hit.
  if (fighter.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.45 * (fighter.flash / 5)})`;
    ctx.beginPath();
    ctx.ellipse(fighter.x, fighter.y - 54, 34, 56, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStapler(ctx, def, pose, ko) {
  // Base plate.
  ctx.fillStyle = def.dark;
  roundRect(ctx, -29, -16, 58, 16, 4);
  ctx.fill();
  // Steel strip.
  ctx.fillStyle = def.metal;
  roundRect(ctx, -26, -23, 52, 8, 3);
  ctx.fill();
  // Rear hinge.
  ctx.fillStyle = def.dark;
  ctx.beginPath();
  ctx.arc(-24, -20, 7, 0, Math.PI * 2);
  ctx.fill();
  // Top arm, swinging on its hinge. At rest it sits slightly open; attacks slam it down.
  ctx.save();
  ctx.translate(-24, -20);
  ctx.rotate(ko ? -0.05 : -0.14 + pose.swing);
  ctx.fillStyle = def.body;
  roundRect(ctx, 0, -11, 52, 14, 6);
  ctx.fill();
  ctx.fillStyle = def.light;
  roundRect(ctx, 4, -11, 44, 5, 3);
  ctx.fill();
  // The eye, riding on the arm near the front.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(38, -4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a22';
  ctx.beginPath();
  ctx.arc(40, -4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Accent stripe on the base.
  ctx.fillStyle = def.accent;
  ctx.fillRect(-29, -4, 58, 3);
  // Muzzle glint on a shot's active frame.
  if (pose.glint) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(34, -20, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(34, -20, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHolePunch(ctx, def, pose, ko) {
  // Tray.
  ctx.fillStyle = def.dark;
  roundRect(ctx, -29, -14, 58, 14, 4);
  ctx.fill();
  // Dome body.
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.moveTo(-27, -14);
  ctx.quadraticCurveTo(-27, -52, 0, -52);
  ctx.quadraticCurveTo(27, -52, 27, -14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = def.light;
  ctx.beginPath();
  ctx.moveTo(-20, -20);
  ctx.quadraticCurveTo(-18, -44, 0, -46);
  ctx.quadraticCurveTo(18, -44, 20, -20);
  ctx.closePath();
  ctx.fill();
  // The paper-white ringed hole on the dome's front.
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath();
  ctx.arc(14 + pose.lunge, -34, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(14 + pose.lunge, -34, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = def.dark;
  ctx.beginPath();
  ctx.arc(14 + pose.lunge, -34, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Jaw that lunges forward on a light strike.
  ctx.fillStyle = def.metal;
  roundRect(ctx, 18 + pose.lunge, -26, 12, 10, 2);
  ctx.fill();
  // Top lever, dropping on attacks.
  ctx.save();
  ctx.translate(-20, -48);
  ctx.rotate(ko ? 0.05 : 0.22 + pose.swing * 0.9);
  ctx.fillStyle = def.dark;
  roundRect(ctx, 0, -6, 44, 10, 4);
  ctx.fill();
  ctx.fillStyle = def.accent;
  ctx.fillRect(34, -6, 8, 10);
  ctx.restore();
  // The eye on the dome.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-6, -38, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a22';
  ctx.beginPath();
  ctx.arc(-4, -38, 3, 0, Math.PI * 2);
  ctx.fill();
  // Muzzle glint on a shot's active frame.
  if (pose.glint) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(36, -30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(36, -30, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectiles(ctx, state) {
  for (const p of state.projectiles) {
    if (!p.active) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'staple') {
      ctx.rotate(p.vx > 0 ? 0.3 : Math.PI - 0.3);
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.lineTo(8, 4);
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8, 4);
      ctx.stroke();
    } else {
      ctx.rotate(state.frame * 0.35);
      ctx.fillStyle = '#f4f1e6';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e6fd8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#2e6fd8';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.max);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(p.size, 0);
      ctx.moveTo(0, -p.size);
      ctx.lineTo(0, p.size);
      ctx.stroke();
    } else {
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    }
    ctx.restore();
  }
}

function drawHealthBar(ctx, x, y, width, fighter, flipped) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, width + 6, 28, 5);
  ctx.fill();
  // Ghost trail: the pale segment draining behind the real bar.
  const ghostW = (fighter.ghost / FIGHTER.health) * width;
  const hpW = (fighter.health / FIGHTER.health) * width;
  ctx.fillStyle = '#e8d9b0';
  if (flipped) ctx.fillRect(x + width - ghostW, y, ghostW, 22);
  else ctx.fillRect(x, y, ghostW, 22);
  const grad = ctx.createLinearGradient(x, y, x + width, y);
  if (flipped) {
    grad.addColorStop(0, fighter.def.dark);
    grad.addColorStop(1, fighter.def.body);
  } else {
    grad.addColorStop(0, fighter.def.body);
    grad.addColorStop(1, fighter.def.dark);
  }
  ctx.fillStyle = grad;
  if (flipped) ctx.fillRect(x + width - hpW, y, hpW, 22);
  else ctx.fillRect(x, y, hpW, 22);
  ctx.strokeStyle = '#0d1020';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, 22);
  // Segment ticks every 25 health.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i += 1) {
    const tx = x + (width * i) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, y);
    ctx.lineTo(tx, y + 22);
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  const a = state.fighters[0];
  const b = state.fighters[1];
  drawHealthBar(ctx, 40, 26, 430, a, false);
  drawHealthBar(ctx, VIEW.width - 40 - 430, 26, 430, b, true);

  ctx.font = `700 20px ${FONT}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#eef1f5';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.name, 40, 72);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.name, VIEW.width - 40, 72);
  ctx.font = `400 13px ${FONT}`;
  ctx.fillStyle = '#aab2cc';
  ctx.textAlign = 'left';
  ctx.fillText(a.def.title, 40, 90);
  ctx.textAlign = 'right';
  ctx.fillText(b.def.title, VIEW.width - 40, 90);

  // Round-win pips beside the clock.
  for (let i = 0; i < ROUND.winsToTake; i += 1) {
    ctx.fillStyle = i < state.wins[0] ? '#ffd23e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(500 + i * 18, 37, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < state.wins[1] ? '#ffd23e' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(661 + i * 18, 37, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clock.
  const seconds = Math.max(0, Math.ceil(state.timerFrames / 60));
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 539, 18, 100, 40, 6);
  ctx.fill();
  ctx.strokeStyle = '#0d1020';
  ctx.lineWidth = 2;
  ctx.strokeRect(539, 18, 100, 40);
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = seconds <= 10 && state.phase === 'fight' ? '#ff5d5d' : '#eef1f5';
  ctx.fillText(String(seconds), 589, 50);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = '#aab2cc';
  ctx.fillText(`ROUND ${state.round}`, 589, 76);
}

function banner(ctx, big, small, color) {
  ctx.textAlign = 'center';
  ctx.font = `900 72px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(10,12,24,0.85)';
  ctx.strokeText(big, VIEW.width / 2, 250);
  ctx.fillStyle = color;
  ctx.fillText(big, VIEW.width / 2, 250);
  if (small !== null) {
    ctx.font = `700 26px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeText(small, VIEW.width / 2, 296);
    ctx.fillStyle = '#eef1f5';
    ctx.fillText(small, VIEW.width / 2, 296);
  }
}

function drawBanners(ctx, state) {
  if (state.phase === 'intro') {
    if (state.phaseFrame < ROUND.bellFrame) banner(ctx, `ROUND ${state.round}`, null, '#ffd23e');
    else banner(ctx, 'FIGHT!', null, '#ffffff');
    return;
  }
  if (state.phase === 'roundEnd') {
    if (state.roundWinner === null) {
      banner(ctx, 'DRAW', 'NO WINNER — THE ROUND IS REPLAYED', '#eef1f5');
    } else {
      const winner = state.fighters[state.roundWinner];
      const timedOut = state.timerFrames <= 0;
      banner(ctx, timedOut ? 'TIME!' : 'K.O.!', `${winner.def.name} TAKES THE ROUND`, '#ffd23e');
    }
    return;
  }
  if (state.phase === 'matchEnd') {
    const winner = state.fighters[state.matchWinner];
    banner(ctx, 'K.O.!', `${winner.def.name} WINS THE MATCH`, '#ffd23e');
    ctx.textAlign = 'center';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillStyle = '#eef1f5';
    ctx.fillText('ENTER — REMATCH      T — TITLE SCREEN', VIEW.width / 2, 340);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,12,24,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.font = `900 92px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#7a4a00';
  ctx.strokeText('STAPLE CLASH', VIEW.width / 2, 150);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('STAPLE CLASH', VIEW.width / 2, 150);
  ctx.font = `400 22px ${FONT}`;
  ctx.fillStyle = '#eef1f5';
  ctx.fillText('an office-supply duel on one desk', VIEW.width / 2, 188);

  // The versus tableau: both fighters facing each other under the title.
  const tableau = [
    { def: state.fighters[0].def, x: 430, facing: 1 },
    { def: state.fighters[1].def, x: 749, facing: -1 },
  ];
  for (const t of tableau) {
    ctx.save();
    ctx.translate(t.x, 470);
    ctx.scale(t.facing, 1);
    if (t.def.key === 'stapler') drawStapler(ctx, t.def, { swing: -0.14, lunge: 0, glint: false }, false);
    else drawHolePunch(ctx, t.def, { swing: 0.22, lunge: 0, glint: false }, false);
    ctx.restore();
  }
  ctx.font = `900 44px ${FONT}`;
  ctx.fillStyle = '#ff5d8f';
  ctx.fillText('VS', VIEW.width / 2, 452);

  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#eef1f5';
  ctx.fillText('STAPLER', 430, 512);
  ctx.fillText('HOLE PUNCH', 749, 512);
  ctx.font = `400 14px ${FONT}`;
  ctx.fillStyle = '#aab2cc';
  ctx.fillText('The Desk Enforcer', 430, 534);
  ctx.fillText('The Paperweight Poet', 749, 534);

  // Controls in both top corners.
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#eef1f5';
  ctx.fillText('P1 — STAPLER', 30, 130);
  ctx.font = `400 14px ${FONT}`;
  ctx.fillStyle = '#c8cede';
  ctx.fillText('A / D move    W jump', 30, 152);
  ctx.fillText('S guard    F light', 30, 172);
  ctx.fillText('G heavy    E staple shot', 30, 192);
  ctx.fillText('double-tap A / D dash', 30, 212);
  ctx.textAlign = 'right';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#eef1f5';
  ctx.fillText('P2 — HOLE PUNCH', VIEW.width - 30, 130);
  ctx.font = `400 14px ${FONT}`;
  ctx.fillStyle = '#c8cede';
  ctx.fillText('arrows move    up jump', VIEW.width - 30, 152);
  ctx.fillText('down guard    K light', VIEW.width - 30, 172);
  ctx.fillText('L heavy    O paper blast', VIEW.width - 30, 192);
  ctx.fillText('double-tap arrows dash', VIEW.width - 30, 212);

  // Blinking prompt.
  if (state.frame % 60 < 36) {
    ctx.textAlign = 'center';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('ENTER — FIGHT THE CPU        K — TWO PLAYERS, ONE KEYBOARD', VIEW.width / 2, 590);
  }
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  return {
    /** Paint `state` for `screen` ('title', 'play' or 'paused'). */
    draw(state, screen) {
      ctx.save();
      if (state.shake > 0) {
        const mag = state.shake;
        ctx.translate(Math.sin(state.frame * 12.9898) * mag, Math.cos(state.frame * 7.233) * mag);
      }
      drawStage(ctx, state);
      drawProjectiles(ctx, state);
      for (const fighter of state.fighters) drawFighterFigure(ctx, fighter);
      drawParticles(ctx, state);
      ctx.restore();

      if (screen === SCREEN_TITLE) {
        drawHud(ctx, state);
        drawTitle(ctx, state);
        return;
      }
      drawHud(ctx, state);
      drawBanners(ctx, state);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(10,12,24,0.7)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        banner(ctx, 'PAUSED', 'P — RESUME', '#eef1f5');
      }
    },
  };
}
