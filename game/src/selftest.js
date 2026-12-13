// A scripted battle played through the real rules in memory, so a broken module shows up as a
// failed self-test instead of a blank board.

import { createBattle, unitById } from './state.js';
import { resolveStrike, useAbility, endActivation } from './combat.js';
import { reachableTiles, pathTo, distance, hasLineOfSight } from './grid.js';
import { currentActor } from './turnorder.js';
import { stepEnemyPhase } from './ai.js';

/** Plays a scripted battle through the real rules and reports it in #status. */
export function runSelftest(statusEl, moveAlong) {
  const st = createBattle(20261213);
  for (const u of st.units) if (u.side === 'ash') u.hp = 70;
  const warden = unitById(st, 'a0');
  useAbility(st, warden, 'ward', warden);
  let attacks = 0;
  let guard = 0;
  let enemyTurns = 0;
  while (!st.outcome && guard < 900) {
    guard += 1;
    const actor = currentActor(st);
    if (!actor) break;
    if (actor.side === 'raider') {
      stepEnemyPhase(st);
      enemyTurns += 1;
      continue;
    }
    const target = st.units
      .filter((u) => u.alive && u.side === 'raider')
      .sort((a, b) => distance(actor, a) - distance(actor, b))[0];
    if (!target) break;
    if (distance(actor, target) > actor.rng || !hasLineOfSight(st, actor.x, actor.y, target.x, target.y)) {
      const spot = bestApproach(st, actor, target);
      if (spot && (spot.x !== actor.x || spot.y !== actor.y)) {
        const path = pathTo(st, actor, spot.x, spot.y);
        moveAlong(actor, path);
      }
    }
    if (distance(actor, target) <= actor.rng && hasLineOfSight(st, actor.x, actor.y, target.x, target.y)) {
      resolveStrike(st, actor, target);
      attacks += 1;
    }
    if (!st.outcome) endActivation(st);
  }
  const ok = st.outcome === 'victory' && attacks > 0 && enemyTurns > 0;
  statusEl.textContent = ok
    ? `SELFTEST OK ${st.round} rounds ${attacks} attacks`
    : `SELFTEST FAIL outcome=${st.outcome} attacks=${attacks} enemy=${enemyTurns} guard=${guard}`;
}

function bestApproach(st, unit, target) {
  const reach = reachableTiles(st, unit);
  let best = null;
  for (const tile of [{ x: unit.x, y: unit.y, cost: 0 }, ...reach.values()]) {
    if (distance(tile, target) > unit.rng) continue;
    if (!hasLineOfSight(st, tile.x, tile.y, target.x, target.y)) continue;
    const score = -(tile.cost ?? 0);
    if (!best || score > best.score) best = { ...tile, score };
  }
  return best;
}

