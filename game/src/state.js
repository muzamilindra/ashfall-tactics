// Battle state: the seeded RNG, the roster on the board, the event log, floating numbers and
// the four ways a battle ends (raiders broken, Ashwatch broken, twelve rounds spent).

import { ASH, RAIDER, ROSTER, createUnit } from './units.js';
import { beginRound } from './turnorder.js';

export const SEED = 20261213;
export const MAX_ROUNDS = 12;

/** mulberry32: one small deterministic stream so a seed always replays the same battle. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createBattle(seed = SEED) {
  const state = {
    seed,
    rng: makeRng(seed),
    round: 1,
    maxRounds: MAX_ROUNDS,
    units: [],
    queue: [],
    turnIndex: 0,
    phase: 'player',        // player | enemy | over
    selected: null,         // unit id the player is commanding
    hover: null,            // {x, y} tile under the mouse
    target: null,           // unit id under the preview
    mode: 'idle',           // idle | ability
    ability: null,          // ability id being aimed
    log: [],
    fx: [],
    shiver: [],
    ignited: new Map(),
    fallen: [],
    threats: null,
    intents: null,
    secondary: null,
    preview: null,
    outcome: null,          // victory | defeat
    banner: null,
    stats: { attacks: 0, damage: 0, kills: 0, lost: 0, enemyActions: 0, turns: 0 },
  };
  ROSTER.ash.forEach((r, i) => state.units.push(createUnit(`a${i}`, r.cls, r.name, r.x, r.y)));
  ROSTER.raider.forEach((r, i) => state.units.push(createUnit(`r${i}`, r.cls, r.name, r.x, r.y)));
  beginRound(state, 1);
  state.selected = state.queue[0] ?? null;
  return state;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) ?? null;
}

export function selectedUnit(state) {
  return state.selected ? unitById(state, state.selected) : null;
}

export const raidersLeft = (state) => state.units.filter((u) => u.alive && u.side === RAIDER).length;
export const ashLeft = (state) => state.units.filter((u) => u.alive && u.side === ASH).length;

/** Newest first, six kept: the little feed at the bottom of the side panel. */
export function logEvent(state, text, tone = 'plain') {
  state.log.unshift({ text, tone, round: state.round });
  if (state.log.length > 6) state.log.pop();
}

/** A number that floats up off a tile. */
export function pushFx(state, x, y, text, tone = 'dmg') {
  state.fx.push({ x, y, text, tone, t: 0, dur: 900 });
  if (state.fx.length > 24) state.fx.shift();
}

/** A short shake on the unit occupying a tile. */
export function shiverAt(state, x, y) {
  state.shiver.push({ x, y, t: 0, dur: 260 });
}

/** Sets state.outcome once and returns true if the battle is over. */
export function checkOutcome(state) {
  if (state.outcome) return true;
  if (raidersLeft(state) === 0) {
    state.outcome = 'victory';
    state.phase = 'over';
    return true;
  }
  if (ashLeft(state) === 0) {
    state.outcome = 'defeat';
    state.phase = 'over';
    return true;
  }
  return false;
}

export function selectUnit(state, id) {
  const u = id ? unitById(state, id) : null;
  state.selected = u && u.alive && u.side === ASH ? u.id : null;
  state.mode = 'idle';
  state.ability = null;
  state.target = null;
}
