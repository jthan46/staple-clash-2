// The CPU rival. It re-plans every few frames from the seeded RNG: approach when far,
// fire a projectile from long range, dash or jump in from mid range, strike up close, and
// guard when it sees the other fighter attacking or dashing in. A plan is a short queue of
// per-frame inputs, so a double-tap dash is just "press, release, press" in the queue and
// flows through the same input path a human's keys take.

import { MOVES } from './config.js';

function idleInput() {
  return { dir: 0, jump: false, guard: false, light: false, heavy: false, shot: false };
}

function heldInput(dir, frames) {
  const out = [];
  for (let i = 0; i < frames; i += 1) {
    const step = idleInput();
    step.dir = dir;
    out.push(step);
  }
  return out;
}

export function createAI(random) {
  let plan = [];

  function planGuard(frames) {
    const out = [];
    for (let i = 0; i < frames; i += 1) {
      const step = idleInput();
      step.guard = true;
      out.push(step);
    }
    return out;
  }

  function planAttack(kind) {
    const move = MOVES[kind];
    const total = move.startup + move.active + move.recovery + 4;
    const out = [];
    const first = idleInput();
    first[kind] = true;
    out.push(first);
    for (let i = 1; i < total; i += 1) out.push(idleInput());
    return out;
  }

  function replan(state, me) {
    const self = state.fighters[me];
    const foe = state.fighters[1 - me];
    const gap = Math.abs(foe.x - self.x);
    const toward = foe.x > self.x ? 1 : -1;
    const roll = random();

    // Guard: the foe is winding up or dashing in close by, and the CPU reads it.
    if ((foe.state === 'attack' || foe.state === 'dash') && gap < 190 && roll < 0.62) {
      return planGuard(12 + Math.floor(random() * 8));
    }
    // Long range: sometimes answer with a projectile of its own.
    if (gap > 330 && roll < 0.4) return planAttack('shot');
    // Mid range: close the distance, sometimes with a dash or a jump-in.
    if (gap > 130) {
      if (roll < 0.25) {
        const dash = [];
        const tap = idleInput(); tap.dir = toward; dash.push(tap);
        dash.push(idleInput(), idleInput());
        for (let i = 0; i < 12; i += 1) {
          const step = idleInput(); step.dir = toward; dash.push(step);
        }
        return dash;
      }
      if (roll < 0.45) {
        const jumpIn = [];
        const first = idleInput(); first.dir = toward; first.jump = true; jumpIn.push(first);
        for (let i = 0; i < 20; i += 1) {
          const step = idleInput(); step.dir = toward; jumpIn.push(step);
        }
        return jumpIn;
      }
      return heldInput(toward, 8 + Math.floor(random() * 8));
    }
    // Just outside strike range: walk in.
    if (gap > 95) return heldInput(toward, 6);
    // In range: mix light and heavy, sometimes step back to breathe.
    if (roll < 0.35) return planAttack('light');
    if (roll < 0.62) return planAttack('heavy');
    if (roll < 0.72) return heldInput(-toward, 8);
    return planAttack('light');
  }

  /** This frame's input for fighter `me` (0 or 1) in world `state`. */
  function decide(state, me) {
    if (plan.length === 0) plan = replan(state, me);
    const next = plan.shift();
    return next === undefined ? idleInput() : next;
  }

  return { decide };
}
