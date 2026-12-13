// Combat: the damage formula (cover, elevation, flank, spotter, mark), the hit formula and every
// ability that resolves, plus counters, shoves, shields, burning and the end of an activation.
// The preview panel and the AI both read strikeMath, so what you see is what lands.

import {
  coverAt, elevationAt, terrainAt, unitAt, neighboursOf, hasLineOfSight, distance, ignite,
} from './grid.js';
import { ASH, RAIDER } from './units.js';
import { logEvent, pushFx, shiverAt, checkOutcome, unitById } from './state.js';
import { advanceTurn, currentActor } from './turnorder.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** An ally of `attacker` stands on the far side of the target: a pincer. */
export function isFlanked(state, attacker, target) {
  const foes = neighboursOf(state, target.x, target.y, attacker.side).filter((u) => u.id !== attacker.id);
  if (foes.length === 0) return false;
  const ax = attacker.x - target.x;
  const ay = attacker.y - target.y;
  return foes.some((u) => ax * (u.x - target.x) + ay * (u.y - target.y) <= 0);
}

/** A friendly body beside the target gives the Ember its spotter bonus. */
export function hasSpotter(state, attacker, target) {
  if (attacker.cls !== 'ember') return false;
  return neighboursOf(state, target.x, target.y, attacker.side).some((u) => u.id !== attacker.id);
}

/**
 * The whole formula, in one place. Returns the damage that would land, the hit chance, and the
 * labelled modifiers that explain both, so a miss can say why it missed.
 */
export function strikeMath(state, attacker, target) {
  const cover = coverAt(state, target.x, target.y);
  const high = elevationAt(state, attacker.x, attacker.y) - elevationAt(state, target.x, target.y);
  const flank = isFlanked(state, attacker, target);
  const spot = hasSpotter(state, attacker, target);
  const wet = Boolean(terrainAt(state, attacker.x, attacker.y).wet);
  const marked = target.marked === state.round;
  const hitMods = [];
  const dmgMods = [];

  let hit = attacker.base;
  if (cover > 0) {
    hit -= Math.round(cover * 100);
    hitMods.push(`cover -${Math.round(cover * 100)}%`);
  }
  if (high < 0) {
    hit += 15 * high;
    hitMods.push(`elevation ${15 * high}%`);
  }
  if (flank) {
    hit += 15;
    hitMods.push('flank +15%');
  }
  if (spot) {
    hit += 20;
    hitMods.push('spotter +20%');
  }
  if (wet) {
    hit -= 10;
    hitMods.push('standing in ford -10%');
  }
  if (marked) {
    hit += 10;
    hitMods.push('marked +10%');
  }

  let dmg = attacker.atk;
  if (high > 0) {
    dmg += 2 * high;
    dmgMods.push(`high ground +${2 * high}`);
  }
  if (spot) {
    dmg += 1;
    dmgMods.push('spotter +1');
  }
  if (flank) {
    dmg *= 1.15;
    dmgMods.push('flank +15%');
  }
  if (cover > 0) {
    dmg *= 1 - cover;
    dmgMods.push(`cover -${Math.round(cover * 100)}%`);
  }
  if (marked) {
    dmg *= 1.3;
    dmgMods.push('marked +30%');
  }
  dmg = Math.max(1, Math.round(dmg) - target.def);

  return {
    dmg, hit: clamp(Math.round(hit), 10, 97), hitMods, dmgMods, cover, high, flank, spot, distance: distance(attacker, target),
  };
}

/** What the panel shows before you commit: damage, chance, the counter you would eat. */
export function strikePreview(state, attacker, target) {
  const math = strikeMath(state, attacker, target);
  const reachable = target.alive && target.rng >= math.distance
    && hasLineOfSight(state, target.x, target.y, attacker.x, attacker.y);
  const back = reachable ? strikeMath(state, target, attacker) : null;
  return {
    attackerId: attacker.id,
    targetId: target.id,
    targetName: target.name,
    targetLabel: target.label,
    targetHp: target.hp + target.shield,
    targetMax: target.maxHp,
    ...math,
    counter: back ? { dmg: Math.max(1, Math.round(back.dmg * 0.55)), hit: clamp(back.hit - 12, 10, 95) } : null,
    willKill: math.dmg >= target.hp + target.shield,
  };
}

/** Wounds go through the shield first. Returns the damage that reached the body. */
export function applyDamage(state, unit, amount, cause = 'hit') {
  if (!unit.alive) return 0;
  let left = Math.max(0, Math.round(amount));
  if (unit.shield > 0) {
    const soaked = Math.min(unit.shield, left);
    unit.shield -= soaked;
    left -= soaked;
    pushFx(state, unit.x, unit.y, `-${soaked}`, 'shield');
  }
  unit.hp -= left;
  state.stats.damage += left;
  pushFx(state, unit.x, unit.y, `-${Math.max(1, amount)}`, cause === 'fire' ? 'fire' : 'dmg');
  shiverAt(state, unit.x, unit.y);
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.alive = false;
    state.fallen.push({ x: unit.x, y: unit.y, cls: unit.cls, side: unit.side });
    if (unit.side === ASH) state.stats.lost += 1;
    else state.stats.kills += 1;
    logEvent(state, `${unit.name} is down.`, unit.side === ASH ? 'bad' : 'good');
  }
  return left;
}

export function healUnit(state, unit, hp, shield = 0) {
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + hp);
  unit.shield += shield;
  pushFx(state, unit.x, unit.y, `+${unit.hp - before}`, 'heal');
  if (shield > 0) pushFx(state, unit.x, unit.y + 0.4, `+${shield} shield`, 'shield');
}

/** The one attack every unit can make: hit roll, damage, counter. */
export function resolveStrike(state, attacker, target) {
  const math = strikeMath(state, attacker, target);
  state.stats.attacks += 1;
  const hit = state.rng() * 100 < math.hit;
  if (!hit) {
    pushFx(state, target.x, target.y, 'miss', 'miss');
    logEvent(state, `${attacker.name} misses ${target.name} — ${math.hitMods.join(', ') || 'a clean shot, still short'}.`, 'miss');
    pushFx(state, attacker.x, attacker.y, `${math.hit}%`, 'miss');
    return { hit: false, damage: 0, math };
  }
  const damage = math.dmg;
  applyDamage(state, target, damage);
  logEvent(state, `${attacker.name} hits ${target.name} for ${damage}${math.dmgMods.length ? ` (${math.dmgMods.join(', ')})` : ''}.`, 'hit');
  let counter = null;
  if (target.alive && target.rng >= math.distance && hasLineOfSight(state, target.x, target.y, attacker.x, attacker.y)) {
    const back = strikeMath(state, target, attacker);
    const chance = clamp(back.hit - 12, 10, 95);
    if (state.rng() * 100 < chance) {
      const riposte = Math.max(1, Math.round(back.dmg * 0.55));
      applyDamage(state, attacker, riposte);
      counter = { damage: riposte, hit: chance };
      logEvent(state, `${target.name} counters for ${riposte}.`, 'bad');
    } else {
      counter = { damage: 0, hit: chance };
      logEvent(state, `${target.name} swings back and misses.`, 'plain');
    }
  }
  return { hit: true, damage, counter, math };
}

/** Push a unit away from a source tile, stopping at walls and bodies. Returns tiles moved. */
export function shove(state, unit, fromX, fromY, steps) {
  let dx = unit.x - fromX;
  let dy = unit.y - fromY;
  if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
  else dx = 0;
  dx = Math.sign(dx);
  dy = Math.sign(dy);
  let moved = 0;
  for (let i = 0; i < steps; i += 1) {
    const nx = unit.x + dx;
    const ny = unit.y + dy;
    if (nx < 0 || ny < 0 || nx > 9 || ny > 9 || unitAt(state, nx, ny)) break;
    unit.x = nx;
    unit.y = ny;
    moved += 1;
  }
  if (moved > 0) {
    unit.anim = { fromX: unit.x - dx * moved, fromY: unit.y - dy * moved, t: 0 };
    shiverAt(state, unit.x, unit.y);
  }
  return moved;
}

/** Every ability resolves here: one switch, each case named by what it does. */
export function useAbility(state, user, id, target, tile = null) {
  state.stats.attacks += 1;
  switch (id) {
    case 'ward': {
      healUnit(state, target, 8, 5);
      logEvent(state, `${user.name} wards ${target.name}: +8 HP, 5 shield.`, 'good');
      return { ok: true };
    }
    case 'bash': {
      applyDamage(state, target, 4);
      const moved = shove(state, target, user.x, user.y, 1);
      logEvent(state, `${user.name} bashes ${target.name} for 4${moved ? ' and shoves it back' : ''}.`, 'hit');
      return { ok: true, moved };
    }
    case 'charge': {
      const moved = shove(state, target, user.x, user.y, 2);
      const ground = terrainAt(state, target.x, target.y);
      const bonus = ground.burning ? 4 : ground.wet ? 2 : 0;
      applyDamage(state, target, 5 + bonus);
      logEvent(state, `${user.name} charges ${target.name} for ${5 + bonus}${ground.burning ? ' — into the fire' : ground.wet ? ' — into the ford' : ''}.`, 'hit');
      return { ok: true, moved, bonus };
    }
    case 'impale': {
      const math = strikeMath(state, user, target);
      applyDamage(state, target, 8);
      logEvent(state, `${user.name} impales ${target.name} for 8, through cover.`, 'hit');
      return { ok: true, damage: 8, math };
    }
    case 'kindle': {
      const spot = tile ?? { x: target.x, y: target.y };
      ignite(state, spot.x, spot.y, 3);
      pushFx(state, spot.x, spot.y, 'alight', 'fire');
      logEvent(state, `${user.name} kindles the ground at ${spot.x},${spot.y}.`, 'fire');
      return { ok: true };
    }
    case 'mark': {
      target.marked = state.round;
      pushFx(state, target.x, target.y, 'marked', 'mark');
      logEvent(state, `${user.name} marks ${target.name}: +30% damage this round.`, 'good');
      return { ok: true };
    }
    default:
      return { ok: false };
  }
}

/** Fire bites whoever ends an activation standing in it. */
function burnIfStandingInFire(state, unit) {
  if (!terrainAt(state, unit.x, unit.y).burning) return;
  logEvent(state, `${unit.name} burns in the fire.`, 'fire');
  applyDamage(state, unit, 4, 'fire');
}

/**
 * Close the current activation: burn, mark the unit done, hand the queue on, and end the battle
 * if that was the last raider or the last Ashwatch soldier.
 */
export function endActivation(state) {
  const actor = currentActor(state);
  if (actor) {
    burnIfStandingInFire(state, actor);
    actor.acted = true;
  }
  if (checkOutcome(state)) return { over: true };
  const step = advanceTurn(state);
  state.stats.turns += 1;
  if (step.battleOver) {
    state.outcome = 'defeat';
    state.phase = 'over';
    return { over: true, defeatByTime: true };
  }
  checkOutcome(state);
  const next = currentActor(state);
  if (next) {
    state.selected = next.side === ASH ? next.id : null;
    state.mode = 'idle';
    state.ability = null;
    state.target = null;
    state.phase = next.side === ASH ? 'player' : 'enemy';
    next.moved = false;
  }
  return { over: Boolean(state.outcome), roundOver: step.roundOver, actor: next };
}

/** Every raider within reach of a tile (used by the threat overlay and the AI). */
export function raidersThreatening(state, x, y) {
  return state.units.filter((u) => u.alive && u.side === RAIDER
    && distance(u, { x, y }) <= u.rng && hasLineOfSight(state, u.x, u.y, x, y));
}

export { DIRS, unitById };
