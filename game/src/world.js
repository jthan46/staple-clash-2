// The game's rules and state, with no drawing and no browser in it: two fighters, their
// moves, projectiles, particles, rounds and the match. step() advances one fixed 60 Hz
// frame and returns what happened as bit flags, so the caller can play sounds and announce
// without the world knowing about screens or speakers. Deterministic: the only randomness
// comes from the seeded function handed to createWorld.

import { ARENA, FIGHTER, FIGHTER_DEFS, GROUND_Y, MOVES, PHYSICS, ROUND } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_SHOT = 4;
export const EVENT_KO = 8;
export const EVENT_BELL = 16;
export const EVENT_ROUND = 32;
export const EVENT_MATCH = 64;
export const EVENT_TIMEOUT = 128;

const IDLE = 'idle';
const WALK = 'walk';
const AIR = 'air';
const GUARD = 'guard';
const ATTACK = 'attack';
const HITSTUN = 'hitstun';
const BLOCKSTUN = 'blockstun';
const DASH = 'dash';
const KO = 'ko';
const WIN = 'win';

/** An empty per-frame input: direction held, everything else a one-frame edge. */
export function emptyInput() {
  return { dir: 0, jump: false, guard: false, light: false, heavy: false, shot: false };
}

function makeFighter(index) {
  return {
    index,
    def: FIGHTER_DEFS[index],
    x: FIGHTER.startX[index],
    y: GROUND_Y,
    vy: 0,
    facing: index === 0 ? 1 : -1,
    health: FIGHTER.health,
    ghost: FIGHTER.health,
    state: IDLE,
    stateFrame: 0,
    attack: null,
    attackHit: false,
    guarding: false,
    airborne: false,
    flash: 0,
    dashTime: 0,
    dashDir: 0,
    tapDir: 0,
    tapFrame: -100000,
    prevDir: 0,
  };
}

function clampX(x) {
  return Math.min(ARENA.max - FIGHTER.halfWidth, Math.max(ARENA.min + FIGHTER.halfWidth, x));
}

export function createWorld(random) {
  const fighters = [makeFighter(0), makeFighter(1)];
  const projectiles = [];
  for (let i = 0; i < 4; i += 1) projectiles.push({ active: false, owner: -1, kind: 'staple', x: 0, y: 0, vx: 0 });
  const particles = [];
  const state = {
    frame: 0,
    phase: 'intro',
    phaseFrame: 0,
    round: 1,
    wins: [0, 0],
    timerFrames: ROUND.seconds * 60,
    roundWinner: null,
    matchWinner: null,
    hitstop: 0,
    shake: 0,
    fighters,
    projectiles,
    particles,
  };

  function resetRound() {
    for (let i = 0; i < 2; i += 1) {
      const f = fighters[i];
      f.x = FIGHTER.startX[i];
      f.y = GROUND_Y;
      f.vy = 0;
      f.facing = i === 0 ? 1 : -1;
      f.health = FIGHTER.health;
      f.ghost = FIGHTER.health;
      f.state = IDLE;
      f.stateFrame = 0;
      f.attack = null;
      f.attackHit = false;
      f.guarding = false;
      f.airborne = false;
      f.flash = 0;
      f.dashTime = 0;
      f.dashDir = 0;
      f.tapDir = 0;
      f.tapFrame = -100000;
      f.prevDir = 0;
    }
    for (const p of projectiles) p.active = false;
    particles.length = 0;
    state.phase = 'intro';
    state.phaseFrame = 0;
    state.timerFrames = ROUND.seconds * 60;
    state.roundWinner = null;
    state.hitstop = 0;
    state.shake = 0;
  }

  function resetMatch() {
    state.wins = [0, 0];
    state.round = 1;
    state.matchWinner = null;
    resetRound();
  }

  function spawnSparks(x, y, count, power, color) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= 240) return;
      const angle = random() * Math.PI * 2;
      const speed = power * (0.4 + random() * 0.8);
      particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
        life: 10 + Math.floor(random() * 8), max: 18, size: 2 + random() * 3, color, rot: 0, va: 0,
      });
    }
  }

  function spawnBits(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= 240) return;
      particles.push({
        kind: 'bit', x: x + (random() - 0.5) * 30, y: y - random() * 30,
        vx: (random() - 0.5) * 5, vy: -2 - random() * 3,
        life: 26 + Math.floor(random() * 14), max: 40, size: 4 + random() * 5,
        color: random() < 0.5 ? '#f4f1e6' : '#ffd23e', rot: random() * Math.PI, va: (random() - 0.5) * 0.4,
      });
    }
  }

  function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.kind === 'bit' ? 0.12 : 0.22;
      p.rot += p.va;
      p.life -= 1;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function updateGhosts() {
    for (const f of fighters) {
      if (f.ghost > f.health) f.ghost = Math.max(f.health, f.ghost - 0.35);
    }
  }

  function ownProjectile(owner) {
    for (const p of projectiles) if (p.active && p.owner === owner) return p;
    return null;
  }

  function freeProjectile() {
    for (const p of projectiles) if (!p.active) return p;
    return null;
  }

  /** The hitbox of an attack in progress: from the attacker's front edge outward. */
  function attackBox(attacker, move) {
    const front = attacker.x + attacker.facing * FIGHTER.halfWidth;
    const x0 = attacker.facing > 0 ? front : front - move.range;
    const x1 = attacker.facing > 0 ? front + move.range : front;
    return { x0, x1, y0: attacker.y - 104, y1: attacker.y - 22 };
  }

  function hurtBox(defender) {
    const height = defender.guarding || defender.state === KO ? FIGHTER.crouchHeight : FIGHTER.standHeight;
    return {
      x0: defender.x - FIGHTER.halfWidth, x1: defender.x + FIGHTER.halfWidth,
      y0: defender.y - height, y1: defender.y,
    };
  }

  function boxesOverlap(a, b) {
    return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  }

  function knockOut(loser, winner, events) {
    loser.health = Math.max(0, loser.health);
    loser.state = KO;
    loser.stateFrame = 0;
    loser.attack = null;
    loser.guarding = false;
    state.roundWinner = winner.index;
    state.phase = 'roundEnd';
    state.phaseFrame = 0;
    state.shake = 10;
    return events | EVENT_KO;
  }

  function resolveHit(attacker, defender, move, events) {
    const blocked = defender.guarding && !defender.airborne && defender.state !== KO;
    const hitX = defender.x - attacker.facing * FIGHTER.halfWidth;
    const hitY = defender.y - 70;
    if (blocked) {
      const chip = Math.max(1, Math.round(move.damage * 0.12));
      defender.health = Math.max(0, defender.health - chip);
      defender.state = BLOCKSTUN;
      defender.stateFrame = move.blockstun;
      defender.attack = null;
      defender.x = clampX(defender.x + attacker.facing * move.knockback * 0.35);
      defender.flash = 3;
      state.hitstop = 1;
      spawnSparks(hitX, hitY, 7, 4, '#7fb0ff');
      events |= EVENT_BLOCK;
      if (defender.health <= 0) return knockOut(defender, attacker, events);
      return events;
    }
    defender.health = Math.max(0, defender.health - move.damage);
    defender.state = HITSTUN;
    defender.stateFrame = move.hitstun;
    defender.attack = null;
    defender.x = clampX(defender.x + attacker.facing * move.knockback);
    if (defender.airborne) defender.vy = Math.min(defender.vy, -2);
    defender.flash = 5;
    state.hitstop = move.hitstop;
    if (move === MOVES.heavy) {
      state.shake = 7;
      spawnSparks(hitX, hitY, 16, 7, '#ffd23e');
      spawnBits(hitX, hitY, 6);
    } else {
      spawnSparks(hitX, hitY, 10, 5, '#fff3c4');
    }
    if (attacker.def.key === 'punch') spawnBits(hitX, hitY, 3);
    events |= EVENT_HIT;
    if (defender.health <= 0) return knockOut(defender, attacker, events);
    return events;
  }

  function startAttack(fighter, kind) {
    const move = MOVES[kind];
    fighter.state = ATTACK;
    fighter.stateFrame = 0;
    fighter.attack = kind;
    fighter.attackHit = false;
    fighter.guarding = false;
    fighter.x = clampX(fighter.x + fighter.facing * move.step);
  }

  function updateFighter(fighter, foe, input, events) {
    if (fighter.flash > 0) fighter.flash -= 1;
    if (fighter.state === KO || fighter.state === WIN) return events;
    if (fighter.state === HITSTUN || fighter.state === BLOCKSTUN) {
      fighter.stateFrame -= 1;
      if (fighter.stateFrame <= 0) fighter.state = IDLE;
      return events;
    }
    if (fighter.state === DASH) {
      fighter.x = clampX(fighter.x + fighter.dashDir * PHYSICS.dashSpeed);
      fighter.dashTime -= 1;
      if (fighter.dashTime <= 0) fighter.state = IDLE;
      return events;
    }
    if (fighter.state === ATTACK) {
      fighter.stateFrame += 1;
      const move = MOVES[fighter.attack];
      if (fighter.attack === 'shot' && fighter.stateFrame === move.startup && ownProjectile(fighter.index) === null) {
        const slot = freeProjectile();
        if (slot !== null) {
          slot.active = true;
          slot.owner = fighter.index;
          slot.kind = fighter.def.key === 'stapler' ? 'staple' : 'disc';
          slot.x = fighter.x + fighter.facing * (FIGHTER.halfWidth + 6);
          slot.y = fighter.y - 62;
          slot.vx = fighter.facing * move.speed;
          events |= EVENT_SHOT;
        }
      }
      if (!fighter.attackHit && fighter.stateFrame >= move.startup && fighter.stateFrame < move.startup + move.active) {
        if (boxesOverlap(attackBox(fighter, move), hurtBox(foe))) {
          fighter.attackHit = true;
          events = resolveHit(fighter, foe, move, events);
        }
      }
      if (fighter.stateFrame >= move.startup + move.active + move.recovery) {
        fighter.state = IDLE;
        fighter.attack = null;
      }
      return events;
    }

    // Neutral, walking, airborne or guarding.
    const onGround = !fighter.airborne && fighter.y >= GROUND_Y;
    if (onGround && (fighter.state === IDLE || fighter.state === WALK || fighter.state === GUARD)) {
      fighter.facing = foe.x >= fighter.x ? 1 : -1;
    }
    fighter.guarding = Boolean(input.guard) && onGround;

    // Double-tap the same direction within the window to dash.
    const dir = input.dir;
    if (dir !== 0 && dir !== fighter.prevDir) {
      if (fighter.tapDir === dir && state.frame - fighter.tapFrame <= PHYSICS.dashWindow && onGround) {
        fighter.state = DASH;
        fighter.dashTime = PHYSICS.dashFrames;
        fighter.dashDir = dir;
        fighter.guarding = false;
        fighter.prevDir = dir;
        return events;
      }
      fighter.tapDir = dir;
      fighter.tapFrame = state.frame;
    }
    fighter.prevDir = dir;

    if (input.jump && onGround) {
      fighter.vy = PHYSICS.jumpVelocity;
      fighter.airborne = true;
      fighter.state = AIR;
      fighter.guarding = false;
    } else if (onGround && !fighter.guarding) {
      if (input.light) startAttack(fighter, 'light');
      else if (input.heavy) startAttack(fighter, 'heavy');
      else if (input.shot) startAttack(fighter, 'shot');
    }

    if (fighter.state !== ATTACK) {
      fighter.x = clampX(fighter.x + dir * PHYSICS.walkSpeed);
    }
    if (fighter.airborne || fighter.y < GROUND_Y) {
      fighter.vy = Math.min(fighter.vy + PHYSICS.gravity, PHYSICS.maxFall);
      fighter.y += fighter.vy;
      if (fighter.y >= GROUND_Y) {
        fighter.y = GROUND_Y;
        fighter.vy = 0;
        fighter.airborne = false;
        if (fighter.state === AIR) fighter.state = IDLE;
      }
    }
    if (fighter.state !== ATTACK) {
      fighter.state = fighter.airborne ? AIR : fighter.guarding ? GUARD : dir !== 0 ? WALK : IDLE;
    }
    return events;
  }

  function separateFighters() {
    const a = fighters[0];
    const b = fighters[1];
    if (a.y < GROUND_Y - 0.5 || b.y < GROUND_Y - 0.5) return;
    const dx = b.x - a.x;
    const adx = Math.abs(dx);
    if (adx >= FIGHTER.minSeparation) return;
    if (adx <= 0.001) {
      a.x = clampX(a.x - FIGHTER.minSeparation / 2);
      b.x = clampX(b.x + FIGHTER.minSeparation / 2);
      return;
    }
    const push = (FIGHTER.minSeparation - adx) / 2;
    const s = dx > 0 ? 1 : -1;
    a.x = clampX(a.x - s * push);
    b.x = clampX(b.x + s * push);
  }

  function updateProjectiles(events) {
    for (const p of projectiles) {
      if (!p.active) continue;
      p.x += p.vx;
      if (p.x < ARENA.min - 30 || p.x > ARENA.max + 30) {
        p.active = false;
        continue;
      }
      const foe = fighters[1 - p.owner];
      if (foe.state === KO) continue;
      const box = { x0: p.x - 7, x1: p.x + 7, y0: p.y - 8, y1: p.y + 8 };
      if (boxesOverlap(box, hurtBox(foe))) {
        p.active = false;
        events = resolveHit(fighters[p.owner], foe, MOVES.shot, events);
        if (state.phase !== 'fight') return events;
      }
    }
    return events;
  }

  function endRoundByTimeout(events) {
    const a = fighters[0];
    const b = fighters[1];
    state.phase = 'roundEnd';
    state.phaseFrame = 0;
    state.roundWinner = a.health === b.health ? null : a.health > b.health ? 0 : 1;
    return events | EVENT_TIMEOUT;
  }

  function advanceRound(events) {
    if (state.roundWinner !== null) state.wins[state.roundWinner] += 1;
    if (state.wins[0] >= ROUND.winsToTake || state.wins[1] >= ROUND.winsToTake) {
      state.matchWinner = state.roundWinner;
      state.phase = 'matchEnd';
      state.phaseFrame = 0;
      fighters[state.matchWinner].state = WIN;
      fighters[1 - state.matchWinner].state = KO;
      return events | EVENT_MATCH;
    }
    if (state.roundWinner !== null) state.round += 1;
    resetRound();
    return events;
  }

  /** One fixed step. `p1` and `p2` are that frame's inputs for each fighter. */
  function step(p1, p2) {
    let events = 0;
    state.frame += 1;
    if (state.phase === 'intro') {
      state.phaseFrame += 1;
      if (state.phaseFrame === ROUND.bellFrame) events |= EVENT_BELL;
      if (state.phaseFrame >= ROUND.introFrames) {
        state.phase = 'fight';
        state.phaseFrame = 0;
        events |= EVENT_ROUND;
      }
      updateParticles();
      return events;
    }
    if (state.phase === 'roundEnd') {
      state.phaseFrame += 1;
      updateParticles();
      if (state.phaseFrame >= ROUND.holdFrames) events = advanceRound(events);
      return events;
    }
    if (state.phase === 'matchEnd') {
      state.phaseFrame += 1;
      updateParticles();
      return events;
    }
    if (state.hitstop > 0) {
      state.hitstop -= 1;
      updateParticles();
      return 0;
    }
    events = updateFighter(fighters[0], fighters[1], p1, events);
    if (state.phase === 'fight') events = updateFighter(fighters[1], fighters[0], p2, events);
    if (state.phase !== 'fight') {
      updateParticles();
      return events;
    }
    separateFighters();
    events = updateProjectiles(events);
    if (state.phase !== 'fight') {
      updateParticles();
      return events;
    }
    updateParticles();
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 1);
    updateGhosts();
    state.timerFrames -= 1;
    if (state.timerFrames <= 0) events = endRoundByTimeout(events);
    return events;
  }

  resetMatch();
  return { state, resetMatch, resetRound, step };
}
