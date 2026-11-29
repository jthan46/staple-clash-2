// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and paused; the match itself
// runs through the world's intro, fight, round-end and match-end phases.
//
// ?seed=N fixes the match. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BELL, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_MATCH, EVENT_ROUND, EVENT_SHOT, EVENT_TIMEOUT,
  createWorld, emptyInput,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_TITLE, ACTION_TWOPLAYER, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createAI } from './ai.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  const cpu = createAI(createRandom((seed ^ 0x51f15e) | 0));
  const demoA = createAI(createRandom((seed ^ 0x11111111) | 0));
  const demoB = createAI(createRandom((seed ^ 0x22222222) | 0));
  let screen = SCREEN_TITLE;
  let mode = 'cpu';
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and the hits.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch(nextMode) {
    mode = nextMode;
    world.resetMatch();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(mode === 'cpu' ? 'Playing against the CPU. Stapler versus hole punch.' : 'Two players, one keyboard. Stapler versus hole punch.');
  }

  function playEventSounds(events) {
    if (events & EVENT_BELL) audio.bell();
    if (events & EVENT_HIT) audio.hit(false);
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_SHOT) audio.shot();
    if (events & EVENT_KO) audio.ko();
  }

  function announceEvents(events) {
    if (events & EVENT_KO) {
      const winner = world.state.fighters[world.state.roundWinner];
      announce(`K.O.! ${winner.def.name} takes the round.`);
    } else if (events & EVENT_TIMEOUT) {
      const winner = world.state.roundWinner === null ? null : world.state.fighters[world.state.roundWinner];
      announce(winner === null ? 'Draw. The round is replayed.' : `Time! ${winner.def.name} takes the round.`);
    } else if (events & EVENT_MATCH) {
      const winner = world.state.fighters[world.state.matchWinner];
      announce(`${winner.def.name} wins the match. Press Enter for a rematch, T for the title screen.`);
    } else if (events & EVENT_ROUND) {
      announce(`Round ${world.state.round}. Fight!`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) startMatch('cpu');
      else if (actions & ACTION_TWOPLAYER) startMatch('2p');
      return;
    }
    if (world.state.phase === 'matchEnd') {
      if (actions & ACTION_CONFIRM) startMatch(mode);
      else if (actions & ACTION_TITLE) {
        screen = SCREEN_TITLE;
        world.resetMatch();
        announce('Staple Clash. Press Enter to fight the CPU, K for two players.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // A CPU-versus-CPU demo plays behind the title overlay.
      const a = demoA.decide(world.state, 0);
      const b = demoB.decide(world.state, 1);
      const events = world.step(a, b);
      playEventSounds(events);
      return;
    }
    const { p1, p2 } = input.poll();
    const second = mode === 'cpu' ? cpu.decide(world.state, 1) : p2;
    const events = world.step(p1, second);
    playEventSounds(events);
    announceEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running game rather than letting the round run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Staple Clash. Press Enter to fight the CPU, K for two players.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
