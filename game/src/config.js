// Every tuning number and colour for Staple Clash, in one place. The playfield is a fixed
// 1179x627 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. All distances are in logical pixels, all times in 60 Hz frames.

export const VIEW = { width: 1179, height: 627 };
export const GROUND_Y = 512;
export const ARENA = { min: 64, max: 1115 };

export const FIGHTER = {
  halfWidth: 29,
  standHeight: 108,
  crouchHeight: 78,
  minSeparation: 56,
  startX: [340, 839],
  health: 100,
};

export const PHYSICS = {
  gravity: 0.85,
  maxFall: 18,
  walkSpeed: 4.3,
  jumpVelocity: -15.5,
  dashSpeed: 11.5,
  dashFrames: 11,
  dashWindow: 16,
};

export const ROUND = {
  seconds: 60,
  introFrames: 100,
  /** The intro banner flips from "ROUND n" to "FIGHT!" this many frames in. */
  bellFrame: 55,
  holdFrames: 170,
  winsToTake: 2,
};

/**
 * Moves. `range` is measured past the fighter's front edge; `step` is the small forward
 * hop taken when the move starts. Times are in frames: startup / active / recovery.
 */
export const MOVES = {
  light: { startup: 6, active: 4, recovery: 9, range: 54, damage: 5, hitstun: 11, blockstun: 7, knockback: 3.5, hitstop: 2, step: 1.4 },
  heavy: { startup: 13, active: 5, recovery: 17, range: 68, damage: 11, hitstun: 17, blockstun: 11, knockback: 7.5, hitstop: 4, step: 2.8 },
  shot: { startup: 10, active: 1, recovery: 15, range: 0, damage: 6, hitstun: 10, blockstun: 7, knockback: 3, hitstop: 2, step: 0, speed: 9.5 },
};

/** The two fighters: a red stapler and a blue hole punch, duelling on an office desk. */
export const FIGHTER_DEFS = [
  { key: 'stapler', name: 'STAPLER', title: 'The Desk Enforcer', body: '#d8402e', dark: '#9c2718', light: '#ff8a70', accent: '#ffd23e', metal: '#c9ced6' },
  { key: 'punch', name: 'HOLE PUNCH', title: 'The Paperweight Poet', body: '#2e6fd8', dark: '#1a4390', light: '#7fb0ff', accent: '#ff5d8f', metal: '#c9ced6' },
];

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
