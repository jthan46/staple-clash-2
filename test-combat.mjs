// Headless combat tests for Staple Clash: run the real simulation in Node, no browser,
// no canvas. `node test-combat.mjs` — every check must pass.
import { createRandom } from './game/src/random.js';
import { createWorld, emptyInput } from './game/src/world.js';
import { createAI } from './game/src/ai.js';
import { stageShot } from './game/src/shots.js';

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${detail === '' ? '' : ` — ${detail}`}`);
  }
}

function freshWorld(seed = 1) {
  return createWorld(createRandom(seed));
}

/** Step until the intro is over and the fight is live. */
function toFight(world) {
  for (let i = 0; i < 100; i += 1) world.step(emptyInput(), emptyInput());
  return world;
}

/** Step `n` frames with the same held inputs (edges only on the first frame). */
function stepN(world, p1, p2, n) {
  for (let i = 0; i < n; i += 1) {
    world.step(i === 0 ? p1 : emptyInput(), i === 0 ? p2 : emptyInput());
  }
}

function place(world, x0, x1) {
  world.state.fighters[0].x = x0;
  world.state.fighters[1].x = x1;
  world.state.fighters[0].facing = 1;
  world.state.fighters[1].facing = -1;
}

function lightInput(dir = 0) {
  const input = emptyInput();
  input.light = true;
  input.dir = dir;
  return input;
}

function heavyInput() {
  const input = emptyInput();
  input.heavy = true;
  return input;
}

function shotInput() {
  const input = emptyInput();
  input.shot = true;
  return input;
}

function guardInput() {
  const input = emptyInput();
  input.guard = true;
  return input;
}

// --- 1. A light strike at range deals exactly 5. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 580);
  stepN(world, lightInput(), emptyInput(), 25);
  check('light hits at range for exactly 5', world.state.fighters[1].health === 95, `health ${world.state.fighters[1].health}`);
}

// --- 2. A light strike whiffs from far away. ---
{
  const world = toFight(freshWorld());
  place(world, 400, 800);
  stepN(world, lightInput(), emptyInput(), 25);
  check('light whiffs from far', world.state.fighters[1].health === 100, `health ${world.state.fighters[1].health}`);
}

// --- 3. A heavy strike lands for 11 at its longer range; a light whiffs there. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 620);
  stepN(world, heavyInput(), emptyInput(), 40);
  check('heavy hits at longer range for 11', world.state.fighters[1].health === 89, `health ${world.state.fighters[1].health}`);
  const world2 = toFight(freshWorld());
  place(world2, 500, 620);
  stepN(world2, lightInput(), emptyInput(), 25);
  check('light whiffs where heavy reaches', world2.state.fighters[1].health === 100, `health ${world2.state.fighters[1].health}`);
}

// --- 4. Guarding turns a hit into chip damage and blockstun. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 580);
  let blocked = false;
  for (let i = 0; i < 25; i += 1) {
    world.step(i === 0 ? lightInput() : emptyInput(), guardInput());
    if (world.state.fighters[1].state === 'blockstun') blocked = true;
  }
  check('guard turns light into 1 chip damage', world.state.fighters[1].health === 99, `health ${world.state.fighters[1].health}`);
  check('guard causes blockstun', blocked, `state ${world.state.fighters[1].state}`);
  const world2 = toFight(freshWorld());
  place(world2, 500, 580);
  for (let i = 0; i < 40; i += 1) world2.step(i === 0 ? heavyInput() : emptyInput(), guardInput());
  check('guard turns heavy into 1 chip damage', world2.state.fighters[1].health === 99, `health ${world2.state.fighters[1].health}`);
}

// --- 5. A projectile flies across the desk and hits for 6. ---
{
  const world = toFight(freshWorld());
  place(world, 400, 650);
  world.step(shotInput(), emptyInput());
  let hitAt = -1;
  for (let i = 0; i < 120; i += 1) {
    world.step(emptyInput(), emptyInput());
    if (world.state.fighters[1].health < 100) {
      hitAt = i;
      break;
    }
  }
  check('projectile hits for 6', world.state.fighters[1].health === 94, `health ${world.state.fighters[1].health}`);
  check('projectile is gone after the hit', !world.state.projectiles.some((p) => p.active && p.owner === 0), 'still active');
  check('projectile took time to cross the desk', hitAt > 5, `hit at frame ${hitAt}`);
}

// --- 6. A jumping opponent sails over a swing. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 580);
  const jump = emptyInput();
  jump.jump = true;
  world.step(emptyInput(), jump);
  for (let i = 0; i < 12; i += 1) world.step(emptyInput(), emptyInput());
  // The punch is near the top of its jump; the stapler swings under it.
  stepN(world, lightInput(), emptyInput(), 20);
  check('jump sails over a swing', world.state.fighters[1].health === 100, `health ${world.state.fighters[1].health}`);
}

// --- 7. A double-tap dashes fast. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 800);
  const x0 = world.state.fighters[1].x;
  const tap = emptyInput();
  tap.dir = -1;
  world.step(emptyInput(), tap);
  world.step(emptyInput(), emptyInput());
  world.step(emptyInput(), emptyInput());
  const tap2 = emptyInput();
  tap2.dir = -1;
  world.step(emptyInput(), tap2);
  for (let i = 0; i < 12; i += 1) world.step(emptyInput(), emptyInput());
  const moved = x0 - world.state.fighters[1].x;
  check('dash covers ground fast', moved > 100, `moved ${moved.toFixed(1)}px`);
}

// --- 8. A round ends on KO and the winner is recorded. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 580);
  world.state.fighters[1].health = 5;
  stepN(world, lightInput(), emptyInput(), 25);
  check('KO ends the round', world.state.phase === 'roundEnd', `phase ${world.state.phase}`);
  check('KO records the round winner', world.state.roundWinner === 0, `winner ${world.state.roundWinner}`);
  check('KO loser is down', world.state.fighters[1].state === 'ko', `state ${world.state.fighters[1].state}`);
  for (let i = 0; i < 180; i += 1) world.step(emptyInput(), emptyInput());
  check('next round starts after the hold', world.state.phase === 'intro' && world.state.round === 2, `phase ${world.state.phase} round ${world.state.round}`);
  check('win is banked', world.state.wins[0] === 1, `wins ${world.state.wins}`);
}

// --- 9. Timeout awards the round to higher health; equal health draws. ---
{
  const world = toFight(freshWorld());
  world.state.timerFrames = 30;
  world.state.fighters[0].health = 80;
  world.state.fighters[1].health = 100;
  for (let i = 0; i < 40; i += 1) world.step(emptyInput(), emptyInput());
  check('timeout ends the round', world.state.phase === 'roundEnd', `phase ${world.state.phase}`);
  check('timeout awards higher health', world.state.roundWinner === 1, `winner ${world.state.roundWinner}`);
  const world2 = toFight(freshWorld());
  world2.state.timerFrames = 30;
  world2.state.fighters[0].health = 80;
  world2.state.fighters[1].health = 80;
  for (let i = 0; i < 40; i += 1) world2.step(emptyInput(), emptyInput());
  check('equal health times out to a draw', world2.state.roundWinner === null, `winner ${world2.state.roundWinner}`);
  for (let i = 0; i < 180; i += 1) world2.step(emptyInput(), emptyInput());
  check('a drawn round is replayed, not banked', world2.state.round === 1 && world2.state.wins[0] === 0 && world2.state.wins[1] === 0, `round ${world2.state.round} wins ${world2.state.wins}`);
}

// --- 10. Hitstop freezes the sim; a heavy hit shakes the screen. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 580);
  let sawHitstop = false;
  world.step(lightInput(), emptyInput());
  for (let i = 0; i < 20; i += 1) {
    world.step(emptyInput(), emptyInput());
    if (world.state.hitstop > 0) sawHitstop = true;
  }
  check('light hit sets hitstop', sawHitstop, 'no hitstop seen');
  const world2 = toFight(freshWorld());
  place(world2, 500, 580);
  world2.step(heavyInput(), emptyInput());
  let maxShake = 0;
  for (let i = 0; i < 40; i += 1) {
    world2.step(emptyInput(), emptyInput());
    maxShake = Math.max(maxShake, world2.state.shake);
  }
  check('heavy hit shakes the screen', maxShake >= 6, `max shake ${maxShake}`);
}

// --- 11. Fighters cannot pass through each other. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 620);
  const walkIn = emptyInput();
  walkIn.dir = 1;
  const walkIn2 = emptyInput();
  walkIn2.dir = -1;
  for (let i = 0; i < 200; i += 1) world.step(walkIn, walkIn2);
  const gap = Math.abs(world.state.fighters[0].x - world.state.fighters[1].x);
  check('fighters keep minimum separation', gap >= 56, `gap ${gap.toFixed(1)}`);
}

// --- 12. Only one projectile of yours can fly at a time. ---
{
  const world = toFight(freshWorld());
  place(world, 400, 800);
  world.step(shotInput(), emptyInput());
  for (let i = 0; i < 30; i += 1) world.step(emptyInput(), emptyInput());
  world.step(shotInput(), emptyInput());
  for (let i = 0; i < 12; i += 1) world.step(emptyInput(), emptyInput());
  const mine = world.state.projectiles.filter((p) => p.active && p.owner === 0).length;
  check('at most one of your projectiles at a time', mine === 1, `${mine} active`);
}

// --- 13. The health bar's ghost trail drains toward the real bar. ---
{
  const world = toFight(freshWorld());
  place(world, 500, 580);
  world.step(lightInput(), emptyInput());
  let ghostAfterHit = null;
  for (let i = 0; i < 25 && ghostAfterHit === null; i += 1) {
    world.step(emptyInput(), emptyInput());
    if (world.state.fighters[1].health < 100) ghostAfterHit = world.state.fighters[1].ghost;
  }
  for (let i = 0; i < 30; i += 1) world.step(emptyInput(), emptyInput());
  check('ghost trail starts above real health', ghostAfterHit !== null && ghostAfterHit > 95, `ghost ${ghostAfterHit}`);
  check('ghost trail drains', ghostAfterHit !== null && world.state.fighters[1].ghost < ghostAfterHit, `ghost ${world.state.fighters[1].ghost}`);
}

// --- 14. The CPU can finish a match on its own against a passive opponent. ---
{
  const world = freshWorld(7);
  const cpu = createAI(createRandom(7));
  let frames = 0;
  while (world.state.phase !== 'matchEnd' && frames < 30000) {
    frames += 1;
    world.step(emptyInput(), cpu.decide(world.state, 1));
  }
  check('CPU finishes a match', world.state.phase === 'matchEnd', `phase ${world.state.phase} after ${frames} frames`);
  check('CPU wins 2-0 against a passive foe', world.state.matchWinner === 1 && world.state.wins[1] === 2, `winner ${world.state.matchWinner} wins ${world.state.wins}`);
}

// --- 15. The play scene stages to its target state. ---
{
  const world = freshWorld(1);
  const scene = stageShot('play', world, 1);
  const s = world.state.fighters[0];
  const p = world.state.fighters[1];
  check('play scene: stapler at 84', s.health === 84, `health ${s.health}`);
  check('play scene: punch at 94', p.health === 94, `health ${p.health}`);
  check('play scene: a projectile is mid-flight', world.state.projectiles.some((proj) => proj.active), 'none active');
  check('play scene: heavy is connecting', p.state === 'attack' && p.attack === 'heavy' && p.stateFrame >= 13 && p.stateFrame < 18, `state ${p.state} ${p.attack} frame ${p.stateFrame}`);
  check('play scene: sparks are flying', world.state.particles.length > 0, 'no particles');
  check('play scene: it is the fight screen', scene.screen === 'play', `screen ${scene.screen}`);
  // Determinism: the same seed stages the same frame.
  const world2 = freshWorld(1);
  stageShot('play', world2, 1);
  check(
    'play scene is deterministic',
    world2.state.fighters[0].health === 84 && world2.state.fighters[0].x === s.x && world2.state.fighters[1].x === p.x,
    `second run health ${world2.state.fighters[0].health} x ${world2.state.fighters[0].x}`,
  );
}

// --- 16. The end scene ends with the CPU winning 2-0. ---
{
  const world = freshWorld(1);
  const scene = stageShot('end', world, 1);
  check('end scene: match is over', world.state.phase === 'matchEnd', `phase ${world.state.phase}`);
  check('end scene: hole punch wins 2-0', world.state.matchWinner === 1 && world.state.wins[1] === 2, `winner ${world.state.matchWinner} wins ${world.state.wins}`);
  check('end scene: it is the fight screen', scene.screen === 'play', `screen ${scene.screen}`);
}

// --- 17. The start scene is a fresh match under the title overlay. ---
{
  const world = freshWorld(1);
  const scene = stageShot('start', world, 1);
  check('start scene: title screen', scene.screen === 'title', `screen ${scene.screen}`);
  check('start scene: fight phase, full bars', world.state.phase === 'fight' && world.state.fighters[0].health === 100 && world.state.fighters[1].health === 100, `phase ${world.state.phase}`);
  check('start scene: no banner phase', world.state.roundWinner === null, `winner ${world.state.roundWinner}`);
}

console.log(`\n${passed}/${passed + failed} tests passed`);
if (failed > 0) process.exitCode = 1;
