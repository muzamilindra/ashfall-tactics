// The shared initiative queue: every living unit, raiders and Ashwatch interleaved by speed,
// plus the round counter and the twelve-round limit the map ends on.

import { ASH } from './units.js';

export const MAX_ROUNDS = 12;

/** Fastest first; ties go to the Ashwatch, then to the lower id, so a round is reproducible. */
export function initiativeOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.spd - a.spd
      || (a.side === ASH ? 0 : 1) - (b.side === ASH ? 0 : 1)
      || a.id.localeCompare(b.id, 'en'));
}

/** Start (or restart) a round: refill the queue and clear everyone's activation. */
export function beginRound(state, round) {
  state.round = round;
  state.turnIndex = 0;
  state.queue = initiativeOrder(state.units).map((u) => u.id);
  for (const u of state.units) {
    u.acted = false;
    u.moved = false;
  }
}

export function currentActor(state) {
  for (let i = state.turnIndex; i < state.queue.length; i += 1) {
    const u = state.units.find((v) => v.id === state.queue[i] && v.alive);
    if (u) return u;
  }
  return null;
}

/**
 * Move to the next living actor. Returns { actor, roundOver, battleOver }:
 * battleOver when the twelfth round is spent with raiders still standing.
 */
export function advanceTurn(state) {
  state.turnIndex += 1;
  while (state.turnIndex < state.queue.length) {
    const u = state.units.find((v) => v.id === state.queue[state.turnIndex] && v.alive);
    if (u) return { actor: u, roundOver: false, battleOver: false };
    state.turnIndex += 1;
  }
  if (state.round >= MAX_ROUNDS) return { actor: null, roundOver: true, battleOver: true };
  beginRound(state, state.round + 1);
  return { actor: currentActor(state), roundOver: true, battleOver: false };
}

/** Who acts after the current actor, for the "next" slot of the strip. */
export function peekNext(state) {
  const order = initiativeOrder(state.units).map((u) => u.id);
  for (let i = state.turnIndex + 1; i < state.queue.length; i += 1) {
    if (state.units.some((u) => u.id === state.queue[i] && u.alive)) {
      return state.units.find((u) => u.id === state.queue[i]);
    }
  }
  const lead = order.find((id) => id !== currentActor(state)?.id);
  return state.units.find((u) => u.id === lead) ?? null;
}

/** The strip: everyone in this round's order, marked done / active / waiting. */
export function queueStrip(state) {
  const active = currentActor(state);
  const seen = new Set();
  const rows = [];
  for (let i = 0; i < state.queue.length; i += 1) {
    const u = state.units.find((v) => v.id === state.queue[i]);
    if (!u || !u.alive || seen.has(u.id)) continue;
    seen.add(u.id);
    rows.push({ unit: u, status: u === active ? 'active' : i < state.turnIndex ? 'done' : 'waiting' });
  }
  return rows;
}
