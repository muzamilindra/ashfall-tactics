// Boot and the scene router, the frame loop, the board drawing and the turn pacing: everything
// the player does enters the game through here, and every mode ends up on the same canvas.

import { createBattle, selectedUnit, unitById, selectUnit, SEED } from './state.js';
import { strikePreview, resolveStrike, useAbility, endActivation } from './combat.js';
import { reachableKeys, pathTo, tilesWithin, unitAt, distance, hasLineOfSight, key } from './grid.js';
import { stepEnemyPhase } from './ai.js';
import { currentActor } from './turnorder.js';
import { drawUnit } from './sprites.js';
import { ABILITIES } from './units.js';
import { buildScene } from './stage.js';
import { runSelftest } from './selftest.js';
import * as R from './render.js';
import * as UI from './ui.js';
import * as SC from './screens.js';
import * as audio from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let state = null;
let scene = 'title';
let frozen = false;
let clock = 0;
let last = 0;
let nextEnemyAt = 0;
let keyboard = false;
const cursor = { x: 4, y: 6 };

window.onerror = (message) => {
  if (statusEl) statusEl.textContent = `ERROR ${message}`;
};
window.addEventListener('unhandledrejection', (e) => {
  if (statusEl) statusEl.textContent = `ERROR ${e.reason}`;
});

// ------------------------------------------------------------------ scenes

// ------------------------------------------------------------------ boot

function boot() {
  const params = new URLSearchParams(window.location.search);
  frozen = params.has('shot');
  if (params.has('selftest')) {
    runSelftest(statusEl, moveAlong);
    return;
  }
  const asked = params.get('scene');
  if (asked === 'title') {
    scene = 'title';
    state = createBattle(SEED);
  } else if (asked) {
    scene = ['battle', 'plan', 'order', 'victory'].includes(asked) ? asked : 'battle';
    state = buildScene(scene);
  } else {
    scene = 'title';
    state = createBattle(SEED);
  }
  requestAnimationFrame(frame);
}

function frame(now) {
  const dt = Math.min(64, now - last || 16);
  last = now;
  tick(dt, now);
  draw(now);
  requestAnimationFrame(frame);
}

/** Time only moves the small things: floats, shakes, slides and the enemy's clock. */
function tick(dt, now) {
  const t = frozen ? 1400 : clock;
  clock += dt;
  if (!state) return;
  for (const u of state.units) {
    if (u.anim) {
      u.anim.t += dt;
      if (u.anim.t >= 200) u.anim = null;
    }
    u.shiver = 0;
  }
  state.fx = state.fx.filter((f) => {
    f.t += dt;
    return f.t < f.dur;
  });
  state.shiver = state.shiver.filter((s) => {
    s.t += dt;
    const u = state.units.find((v) => v.x === s.x && v.y === s.y && v.alive);
    if (u && s.t < s.dur) u.shiver = Math.sin(s.t * 0.12) * 2.6;
    return s.t < s.dur;
  });
  if (frozen || !state.outcome) {
    if (state.phase === 'enemy' && now >= nextEnemyAt) {
      const result = stepEnemyPhase(state);
      nextEnemyAt = now + 620;
      if (result && result.hit) audio.blip('hit');
      if (state.phase === 'player') {
        state.banner = {
          title: 'YOUR MOVE', sub: `${state.units.find((u) => u.id === state.selected)?.name ?? 'Ashwatch'} is up`,
          tone: 'good', start: now, until: now + 1300,
        };
      }
    }
  }
  if (t < 0) clock = 0;
}

// ------------------------------------------------------------------ drawing

function draw(now) {
  const t = frozen ? 1400 : clock;
  UI.beginHud();
  R.drawBackdrop(ctx, t);
  if (scene === 'title') {
    SC.drawTitle(ctx, state, t);
    return;
  }
  R.drawBoard(ctx, state, t);
  drawRanges();
  for (const u of state.units) drawUnit(ctx, u, t);
  R.drawFx(ctx, state);
  drawTarget();
  drawCursor();
  UI.drawTopBar(ctx, state, t);
  UI.drawPanel(ctx, state, t);
  SC.drawBanner(ctx, state, frozen ? 0 : now);
  UI.drawBoardFooter(ctx, state);
  SC.drawOutcome(ctx, state);
}

function drawRanges() {
  if (!state) return;
  const u = selectedUnit(state);
  const active = currentActor(state);
  if (state.threats) R.drawThreat(ctx, state.threats);
  if (state.secondary) R.drawAttackRange(ctx, state.secondary.tiles, true);
  if (!u) return;
  if (!u.moved && u === active && state.phase === 'player') {
    const move = reachableKeys(state, u);
    R.drawMoveRange(ctx, move);
    const ring = new Set();
    for (const k of [key(u.x, u.y), ...move]) {
      const [x, y] = k.split(',').map(Number);
      for (const tile of tilesWithin(state, x, y, u.rng)) if (!move.has(tile)) ring.add(tile);
    }
    R.drawAttackRange(ctx, ring);
  } else if (u === active && state.phase === 'player') {
    R.drawAttackRange(ctx, tilesWithin(state, u.x, u.y, u.rng));
  }
  if (u === active) R.drawActiveRing(ctx, u, frozen ? 1400 : clock);
  const hover = state.hover;
  if (hover && !u.moved && u === active && state.phase === 'player') {
    const path = pathTo(state, u, hover.x, hover.y);
    if (path.length > 0) R.drawPath(ctx, path);
  }
}

function drawTarget() {
  const p = state.preview;
  if (!p) return;
  const target = unitById(state, p.targetId);
  if (target) R.drawTargetMark(ctx, target.x, target.y);
  const u = unitById(state, p.attackerId);
  if (u) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242,168,74,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.setLineDash([4, 5]);
    ctx.moveTo(R.tileXY(u.x, u.y).px + 29, R.tileXY(u.x, u.y).py + 29);
    ctx.lineTo(R.tileXY(target.x, target.y).px + 29, R.tileXY(target.x, target.y).py + 29);
    ctx.stroke();
    ctx.restore();
  }
}

function drawCursor() {
  if (!keyboard || scene === 'title') return;
  const p = R.tileXY(cursor.x, cursor.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(230,237,247,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(p.px + 3, p.py + 3, R.BOARD.tile - 6, R.BOARD.tile - 6);
  ctx.restore();
}

// ------------------------------------------------------------------ play

function refreshPreview() {
  if (!state) return null;
  state.preview = null;
  if (state.phase !== 'player' || state.outcome) return null;
  const u = selectedUnit(state);
  const active = currentActor(state);
  if (!u || u !== active) return null;
  const tile = state.hover;
  const focus = state.target ? unitById(state, state.target) : tile ? unitAt(state, tile.x, tile.y) : null;
  if (!focus || !focus.alive || focus.side === u.side) return null;
  if (distance(u, focus) > u.rng) return null;
  if (!hasLineOfSight(state, u.x, u.y, focus.x, focus.y)) return null;
  state.preview = strikePreview(state, u, focus);
  return state.preview;
}

function moveAlong(unit, path) {
  if (!path || path.length === 0) return;
  const dest = path[path.length - 1];
  unit.anim = { fromX: unit.x, fromY: unit.y, t: 0 };
  unit.x = dest.x;
  unit.y = dest.y;
  unit.moved = true;
  audio.blip('move');
}

function doStrike(target) {
  const u = currentActor(state);
  if (!u || u.side !== 'ash' || state.phase !== 'player' || state.outcome) return;
  if (distance(u, target) > u.rng || !hasLineOfSight(state, u.x, u.y, target.x, target.y)) return;
  const result = resolveStrike(state, u, target);
  audio.blip(result.hit ? 'hit' : 'miss');
  state.target = null;
  state.hover = null;
  finishAction();
}

function doAbility(id, tile) {
  const u = currentActor(state);
  const ab = ABILITIES[id];
  if (!u || !ab || state.phase !== 'player' || state.outcome) return;
  let target = null;
  let at = tile;
  if (ab.target === 'tile') {
    if (!at) return;
    if (distance(u, at) > ab.range) return;
    if (unitAt(state, at.x, at.y)) return;
  } else {
    target = at ? unitAt(state, at.x, at.y) : null;
    if (!target || !target.alive) return;
    if (ab.target === 'ally' && target.side !== u.side) return;
    if (ab.target === 'enemy' && target.side === u.side) return;
    if (distance(u, target) > ab.range) return;
    if (ab.target === 'enemy' && !hasLineOfSight(state, u.x, u.y, target.x, target.y)) return;
  }
  useAbility(state, u, id, target, at);
  audio.blip(id === 'ward' ? 'heal' : 'click');
  state.mode = 'idle';
  state.ability = null;
  state.target = null;
  finishAction();
}

/** One action closes the activation, and the queue takes it from there. */
function finishAction() {
  const before = state.round;
  const res = endActivation(state);
  state.preview = null;
  if (state.outcome) {
    scene = state.outcome === 'victory' ? 'victory' : 'battle';
    audio.blip(state.outcome === 'victory' ? 'win' : 'lose');
    return;
  }
  if (state.round > before) {
    state.banner = { title: `ROUND ${state.round}`, sub: 'The queue refills', tone: 'good', start: performance.now(), until: performance.now() + 1200 };
  }
  if (state.phase === 'enemy') startEnemyPhase();
}

function startEnemyPhase() {
  const now = performance.now();
  state.banner = { title: 'ENEMY TURN', sub: 'The band moves — hatched tiles are threatened', tone: 'bad', start: now, until: now + 1500 };
  nextEnemyAt = now + 520;
  audio.blip('click');
}

function endTurn() {
  if (!state || state.phase !== 'player' || state.outcome) return;
  audio.blip('click');
  finishAction();
}

function clickBoard(tile) {
  const u = selectedUnit(state);
  const active = currentActor(state);
  const occupant = unitAt(state, tile.x, tile.y);
  if (occupant && occupant.side === 'ash') {
    selectUnit(state, occupant.id);
    audio.blip('select');
    return;
  }
  if (occupant && occupant.side === 'raider' && u && u === active && state.phase === 'player') {
    doStrike(occupant);
    return;
  }
  if (u && u === active && state.phase === 'player' && !u.moved) {
    const path = pathTo(state, u, tile.x, tile.y);
    if (path.length > 0) {
      moveAlong(u, path);
      refreshPreview();
      return;
    }
  }
  selectUnit(state, null);
}

function handleHit(hit) {
  if (hit.id === 'deploy' || hit.id === 'newbattle') {
    state = createBattle((Math.random() * 1e9) | 0);
    scene = 'battle';
    audio.unlock();
    audio.blip('click');
    return;
  }
  if (hit.id === 'title') {
    scene = 'title';
    state = createBattle(SEED);
    return;
  }
  if (hit.id === 'endturn') {
    endTurn();
    return;
  }
  if (hit.id === 'ability') {
    state.ability = state.ability === hit.ability ? null : hit.ability;
    state.mode = state.ability ? 'ability' : 'idle';
    audio.blip('select');
    return;
  }
  if (hit.id === 'unit') {
    selectUnit(state, hit.unit);
    audio.blip('select');
  }
}

// ------------------------------------------------------------------ input

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = pointerPos(event);
  keyboard = false;
  if (!state || scene === 'title') return;
  state.hover = R.tileAtPoint(p.x, p.y);
  refreshPreview();
});

canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const p = pointerPos(event);
  const hit = UI.hitTest(p.x, p.y);
  if (hit) {
    handleHit(hit);
    return;
  }
  if (!state || scene === 'title') return;
  const tile = R.tileAtPoint(p.x, p.y);
  if (!tile) return;
  cursor.x = tile.x;
  cursor.y = tile.y;
  if (state.ability && state.phase === 'player') {
    doAbility(state.ability, tile);
    return;
  }
  clickBoard(tile);
});

window.addEventListener('keydown', (event) => {
  if (!state) return;
  const k = event.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter', ' '].includes(k)) event.preventDefault();
  audio.unlock();
  if (scene === 'title') {
    if (k === 'Enter' || k === ' ') handleHit({ id: 'deploy' });
    return;
  }
  if (state.outcome) {
    if (k === 'Enter' || k === ' ') handleHit({ id: 'newbattle' });
    return;
  }
  keyboard = true;
  if (k === 'ArrowUp') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'ArrowDown') cursor.y = Math.min(9, cursor.y + 1);
  else if (k === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'ArrowRight') cursor.x = Math.min(9, cursor.x + 1);
  else if (k === 'Tab') {
    const mine = state.units.filter((u) => u.alive && u.side === 'ash');
    const at = mine.findIndex((u) => u.id === state.selected);
    const next = mine[(at + 1) % mine.length];
    selectUnit(state, next.id);
    cursor.x = next.x;
    cursor.y = next.y;
    audio.blip('select');
  } else if (k.toLowerCase() === 'e') endTurn();
  else if (k === 'Enter' || k === ' ') {
    state.hover = { x: cursor.x, y: cursor.y };
    if (state.ability) doAbility(state.ability, { x: cursor.x, y: cursor.y });
    else {
      refreshPreview();
      clickBoard({ x: cursor.x, y: cursor.y });
    }
  }
});

// ------------------------------------------------------------------ self-test

boot();
