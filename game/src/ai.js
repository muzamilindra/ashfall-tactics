// The raider brain: what each enemy intends to do this round, the tiles it threatens, and one
// enemy activation at a time so the turn can be paced on screen.

import {
  reachableTiles, pathTo, distance, hasLineOfSight, coverAt, sideUnits, tilesWithin,
} from './grid.js';
import { strikeMath, resolveStrike, endActivation } from './combat.js';
import { ASH, RAIDER } from './units.js';
import { currentActor } from './turnorder.js';
import { logEvent } from './state.js';

const VERBS = { raider: 'claw', thrower: 'throw cinder', chieftain: 'cleave' };

/**
 * Read the board for one raider and choose: a tile to stand on and a foe to hit, or the tile
 * that closes the most ground. Score values a kill above chip damage and cover above open ash.
 */
export function planIntent(state, unit) {
  const reach = reachableTiles(state, unit);
  const spots = [{ x: unit.x, y: unit.y, cost: 0 }, ...reach.values()];
  const foes = sideUnits(state, ASH);
  let best = null;

  for (const spot of spots) {
    for (const foe of foes) {
      const d = distance(spot, foe);
      if (d < 1 || d > unit.rng) continue;
      if (!hasLineOfSight(state, spot.x, spot.y, foe.x, foe.y)) continue;
      const math = strikeMath(state, { ...unit, x: spot.x, y: spot.y }, foe);
      const kill = math.dmg >= foe.hp + foe.shield;
      const score = math.dmg * 2.2 + (kill ? 40 : 0) + coverAt(state, spot.x, spot.y) * 14
        + math.hit * 0.06 - spot.cost * 0.4;
      if (!best || score > best.score) best = { score, spot, targetId: foe.id };
    }
  }

  if (best) {
    return {
      unitId: unit.id,
      kind: 'attack',
      path: pathTo(state, unit, best.spot.x, best.spot.y),
      dest: { x: best.spot.x, y: best.spot.y },
      targetId: best.targetId,
      action: VERBS[unit.cls] ?? 'strike',
      label: `${unit.name}: ${VERBS[unit.cls] ?? 'strike'}`,
    };
  }

  let fallback = null;
  for (const spot of reach.values()) {
    const near = foes.reduce((m, f) => Math.min(m, distance(spot, f)), 99);
    const score = -near * 3 + coverAt(state, spot.x, spot.y) * 6 - spot.cost * 0.2;
    if (!fallback || score > fallback.score) fallback = { score, spot };
  }
  const dest = fallback ? fallback.spot : { x: unit.x, y: unit.y };
  return {
    unitId: unit.id,
    kind: 'advance',
    path: pathTo(state, unit, dest.x, dest.y),
    dest: { x: dest.x, y: dest.y },
    targetId: null,
    action: 'advance',
    label: `${unit.name}: advance`,
  };
}

/** Every tile a raider could strike this round, for the danger shading on the board. */
export function threatTiles(state) {
  const out = new Set();
  for (const enemy of state.units.filter((u) => u.alive && u.side === RAIDER)) {
    const reach = reachableTiles(state, enemy);
    for (const spot of [{ x: enemy.x, y: enemy.y }, ...reach.values()]) {
      for (const k of tilesWithin(state, spot.x, spot.y, enemy.rng)) out.add(k);
    }
  }
  return out;
}

/** The order-scene list: one planned action per living raider, with its target. */
export function planAllIntents(state) {
  return state.units
    .filter((u) => u.alive && u.side === RAIDER)
    .sort((a, b) => b.spd - a.spd)
    .map((u) => {
      const plan = planIntent(state, u);
      const target = plan.targetId ? state.units.find((t) => t.id === plan.targetId) : null;
      return {
        unitId: u.id,
        name: u.name,
        label: u.label,
        glyph: u.glyph,
        action: plan.action,
        targetName: target ? target.name : null,
        hp: u.hp,
        maxHp: u.maxHp,
        elite: u.elite,
      };
    });
}

/** Run one raider's activation. Returns the strike result, or null when it just repositioned. */
export function stepEnemyPhase(state) {
  const actor = currentActor(state);
  if (!actor || actor.side !== RAIDER) {
    state.phase = 'player';
    return null;
  }
  const plan = planIntent(state, actor);
  const dest = plan.path.length > 0 ? plan.path[plan.path.length - 1] : { x: actor.x, y: actor.y };
  if (dest.x !== actor.x || dest.y !== actor.y) {
    actor.anim = { fromX: actor.x, fromY: actor.y, t: 0 };
    actor.x = dest.x;
    actor.y = dest.y;
  }
  let result = null;
  if (plan.targetId) {
    const target = state.units.find((u) => u.id === plan.targetId);
    const inRange = target && target.alive && distance(actor, target) <= actor.rng
      && hasLineOfSight(state, actor.x, actor.y, target.x, target.y);
    if (inRange) {
      logEvent(state, `${actor.name} ${plan.action}s ${target.name}.`, 'bad');
      result = resolveStrike(state, actor, target);
    }
  }
  if (!result) logEvent(state, `${actor.name} moves up.`, 'plain');
  state.stats.enemyActions += 1;
  endActivation(state);
  return result;
}
