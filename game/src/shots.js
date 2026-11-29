// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh match, steered by a small choreographer, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
//
// - start: a fresh match forced into the fight phase, drawn under the title overlay.
// - play: a scripted exchange that ends the instant the punch's heavy connects while the
//   stapler's own shot is still mid-flight: stapler 84, punch 94, one live projectile.
// - end: the CPU hole punch against a jobber stapler that walks in and never guards,
//   played until the match is over, then held 34 frames on the winner's banner.

import { createAI } from './ai.js';
import { createRandom } from './random.js';
import { emptyInput } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_FRAME_CAP = 60 * 60 * 3;
const END_FRAME_CAP = 60 * 60 * 20;

function gap(state) {
  return Math.abs(state.fighters[0].x - state.fighters[1].x);
}

function stageStart(world) {
  world.resetMatch();
  world.state.phase = 'fight';
  world.state.phaseFrame = 0;
  return { screen: SCREEN_TITLE };
}

function stagePlay(world) {
  world.resetMatch();
  // Skip the intro so the choreography starts in the fight.
  world.state.phase = 'fight';
  world.state.phaseFrame = 0;
  const stapler = () => world.state.fighters[0];
  const punch = () => world.state.fighters[1];
  let phase = 0;
  let wait = 0;
  let frames = 0;
  let pressed = false;
  let heavyStarted = false;
  let shotAnswered = false;

  while (frames < PLAY_FRAME_CAP) {
    frames += 1;
    const p1 = emptyInput();
    const p2 = emptyInput();
    if (phase === 0) {
      // Both walk in until the gap closes to 212.
      p1.dir = 1;
      p2.dir = -1;
      if (gap(world.state) <= 212) {
        phase = 1;
        pressed = false;
      }
    } else if (phase === 1) {
      // The stapler fires; the punch walks into the staple until it lands.
      if (!pressed) {
        p1.shot = true;
        pressed = true;
      }
      p2.dir = -1;
      if (punch().health < 100) {
        phase = 2;
        wait = 8;
        pressed = false;
      }
    } else if (phase === 2) {
      // Hold still for 8 frames after the hit.
      if (wait > 0) {
        wait -= 1;
        if (wait === 0) phase = 3;
      }
    } else if (phase === 3) {
      // The punch double-taps toward the stapler, dashes in, then lands a light jab.
      if (!pressed) {
        // Tap, two idle frames, tap again: the sim reads that as a dash.
        const step = frames % 4;
        if (step === 0) p2.dir = -1;
        else if (step === 3) p2.dir = -1;
        // Only strike once the dash has finished: an attack pressed mid-dash is swallowed.
        if (gap(world.state) <= 80 && punch().state !== 'dash') {
          p2.light = true;
          pressed = true;
        }
      } else if (stapler().health < 100) {
        phase = 4;
        wait = 10;
      }
    } else if (phase === 4) {
      // Ten idle frames after the jab lands.
      if (wait > 0) {
        wait -= 1;
        if (wait === 0) {
          phase = 5;
          heavyStarted = false;
          shotAnswered = false;
        }
      }
    } else if (phase === 5) {
      // The stapler backs away for 16 frames.
      p1.dir = -1;
      wait += 1;
      if (wait >= 16) {
        phase = 6;
        wait = 0;
      }
    } else if (phase === 6) {
      // The punch closes in, starts a heavy; two frames later the stapler answers with a
      // shot. Freeze on the frame the heavy connects, the staple still mid-flight.
      if (!heavyStarted) {
        if (gap(world.state) <= 100) {
          p2.heavy = true;
          heavyStarted = true;
          wait = 0;
        } else {
          p2.dir = -1;
        }
      } else {
        wait += 1;
        if (wait === 2 && !shotAnswered) {
          p1.shot = true;
          shotAnswered = true;
        }
        if (stapler().health <= 84) {
          return { screen: SCREEN_PLAY, frames };
        }
        if (wait > 60) return { screen: SCREEN_PLAY, frames };
      }
    }
    world.step(p1, p2);
  }
  return { screen: SCREEN_PLAY, frames };
}

function stageEnd(world, seed) {
  world.resetMatch();
  const cpu = createAI(createRandom((seed + 101) | 0));
  // The jobber: walks in forever, swings a hopeful light every 170 frames, never guards.
  let lightTimer = 0;
  let frames = 0;
  while (world.state.phase !== 'matchEnd' && frames < END_FRAME_CAP) {
    frames += 1;
    const cpuInput = cpu.decide(world.state, 1);
    const jobber = emptyInput();
    const s = world.state.fighters[0];
    const p = world.state.fighters[1];
    jobber.dir = p.x > s.x ? 1 : -1;
    lightTimer += 1;
    if (lightTimer >= 170) {
      jobber.light = true;
      lightTimer = 0;
    }
    world.step(jobber, cpuInput);
  }
  // Hold 34 frames on the winner's banner.
  for (let i = 0; i < 34; i += 1) world.step(emptyInput(), emptyInput());
  return { screen: SCREEN_PLAY, frames };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and how many frames the scene ran.
 */
export function stageShot(name, world, seed) {
  if (name === 'play') return stagePlay(world);
  if (name === 'end') return stageEnd(world, seed);
  return stageStart(world);
}
