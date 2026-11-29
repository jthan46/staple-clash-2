# Staple Clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jthan46/staple-clash-2/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jthan46/staple-clash-2/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Staple Clash is an original two-player arena fighter where a stapler and a hole punch duel on an office desk: light and heavy strikes, staple-shot projectiles, guards, dashes, best-of-three rounds, and a CPU rival for solo play.

## The game

A red stapler ("The Desk Enforcer") and a blue hole punch ("The Paperweight Poet") duel
on an office desk at night, under a window moon and a corkboard of sticky notes. Two
players share one keyboard, or one player takes on the CPU. Every round is best of three
with a 60-second clock: light strikes are quick with short reach, heavy strikes hit
harder from further away but leave you open, staple shots and paper blasts fly across
the desk, guards turn hits into chip damage, and double-tapping a direction dashes.
Hits freeze the action for a frame, heavy hits shake the screen and scatter paper scraps,
and the loser stays down with stars circling while the winner bounces.

## Controls

| Action | Player 1 (Stapler) | Player 2 (Hole Punch) |
| --- | --- | --- |
| Move | A / D | Arrow Left / Right |
| Jump | W | Arrow Up |
| Guard (crouch) | S | Arrow Down |
| Light strike | F | K |
| Heavy strike | G | L |
| Staple shot / paper blast | E | O |
| Dash | Double-tap A / D | Double-tap Arrow Left / Right |

Pause with P or Esc. After a match ends, Enter starts a rematch and T returns to the
title screen. On the title screen, Enter fights the CPU and K starts two players.

## How it is built

All original code, plain canvas shapes, synthesized Web Audio, no image or sound files,
no network requests. The source is split by job:

- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — the seeded RNG (mulberry32)
- `game/src/world.js` — the rules: fighters, moves, projectiles, particles, rounds
- `game/src/ai.js` — the CPU rival's plans
- `game/src/input.js` — keyboard input for two players on one keyboard
- `game/src/audio.js` — synthesized sound effects
- `game/src/render.js` — the night desk, the fighters, the HUD and the banners
- `game/src/shots.js` — the staged screenshot scenes behind `?shot=start|play|end`
- `game/src/main.js` — boot, the fixed-step loop, screens and announcements

The simulation runs at a fixed 60 Hz with a seeded RNG, so the same seed always gives
the same match — which is how the screenshots are staged. `test-combat.mjs` at the repo
root checks the combat rules headlessly in Node.

## Running it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Enter to fight the CPU, or K for two players.

To stage a screenshot scene, open `http://localhost:8080/?shot=start&seed=1` (or
`play`, or `end`) and capture the frame once it settles.

## License

MIT — see LICENSE.
