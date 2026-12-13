// The three staged scenes the screenshots are taken from: one fixed mid-fight on the Cinder
// Ford, then the same board with a strike aimed, with the enemy plans open, and after the win.

import { createBattle, unitById, selectUnit, logEvent, SEED } from './state.js';
import { strikePreview } from './combat.js';
import { tilesWithin } from './grid.js';
import { threatTiles, planAllIntents } from './ai.js';

const MID = [
  ['a0', 2, 7, 11], ['a1', 3, 6, 9], ['a2', 1, 5, 10],
  ['r0', 5, 1, 20], ['r1', 6, 6, 9], ['r2', 8, 3, 6], ['r3', 3, 5, 7], ['r4', 9, 2, 7],
];

/** The staged fight every screenshot is taken from: round three, bloodied, mid-board. */
function stageBattle() {
  const st = createBattle(SEED);
  for (const [id, x, y, hp] of MID) {
    const u = unitById(st, id);
    u.x = x;
    u.y = y;
    u.hp = hp;
    u.acted = false;
    u.anim = null;
  }
  st.round = 3;
  st.turnIndex = 4;
  st.fx = [];
  st.log = [];
  logEvent(st, 'Sable braces behind the rubble.', 'plain');
  logEvent(st, 'Quill pins a thrower against the stones.', 'good');
  logEvent(st, 'A thrower cinder clips Wick for 3.', 'bad');
  return st;
}

export function buildScene(kind) {
  const st = stageBattle();
  const warden = unitById(st, 'a0');
  const lancer = unitById(st, 'a1');
  const ember = unitById(st, 'a2');
  const thrower = unitById(st, 'r3');
  if (kind === 'plan') {
    st.turnIndex = 0;
    selectUnit(st, ember.id);
    st.hover = { x: thrower.x, y: thrower.y };
    st.target = thrower.id;
    st.preview = strikePreview(st, ember, thrower);
    st.secondary = { unitId: lancer.id, tiles: tilesWithin(st, lancer.x, lancer.y, lancer.rng) };
    logEvent(st, 'Wick draws a bead over the rubble.', 'plain');
  } else if (kind === 'order') {
    st.intents = planAllIntents(st);
    st.threats = threatTiles(st);
    logEvent(st, 'Five raiders stir behind the smoke.', 'bad');
  } else if (kind === 'victory') {
    for (const id of ['r0', 'r1', 'r2', 'r3', 'r4']) {
      const u = unitById(st, id);
      u.hp = 0;
      u.alive = false;
      st.fallen.push({ x: u.x, y: u.y, cls: u.cls, side: u.side });
    }
    warden.hp = 6;
    lancer.hp = 0;
    lancer.alive = false;
    st.fallen.push({ x: lancer.x, y: lancer.y, cls: lancer.cls, side: lancer.side });
    ember.hp = 4;
    st.round = 4;
    st.outcome = 'victory';
    st.phase = 'over';
    st.stats = { attacks: 9, damage: 52, kills: 5, lost: 1, enemyActions: 11, turns: 19 };
    logEvent(st, 'The last raider goes down at the ford.', 'good');
  } else {
    selectUnit(st, warden.id);
  }
  st.fx = [];
  return st;
}

