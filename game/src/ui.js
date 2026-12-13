// The interface: top bar and turn-order strip, the objective banner, the unit card, the strike
// preview, ability buttons, the field log, the end-turn button, the title screen and the ending.

import { BOARD, PANEL, C, sans, mono, label, box, drawGlyph } from './render.js';
import { ABILITIES } from './units.js';
import { raidersLeft, selectedUnit } from './state.js';
import { queueStrip, peekNext, currentActor } from './turnorder.js';

const ASH_TINT = 'rgba(242,168,74,1)';
const RAIDER_TINT = 'rgba(201,80,77,1)';

let hits = [];

export function beginHud() {
  hits = [];
}

export function hitTest(x, y) {
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}

export function addHit(id, x, y, w, h, extra = {}) {
  hits.push({ id, x, y, w, h, ...extra });
}

const shortName = (u) => (u.side === 'ash' ? u.name : u.label.replace(/^(Cinder|Ash|Pyre) /, ''));

// ------------------------------------------------------------------ top bar

export function drawTopBar(ctx, state, time) {
  ctx.fillStyle = '#0a0f16';
  ctx.fillRect(0, 0, 1280, 84);
  ctx.fillStyle = 'rgba(49,68,90,0.75)';
  ctx.fillRect(0, 83, 1280, 1);
  ctx.fillStyle = C.amber;
  ctx.fillRect(24, 22, 3, 26);
  label(ctx, 'ASHFALL TACTICS', 36, 41, { font: sans(18, 800), fill: C.ink, spacing: 1.4 });
  label(ctx, 'THE CINDER FORD', 36, 58, { font: sans(9, 600), fill: C.faint, spacing: 2.6 });

  drawTurnStrip(ctx, state, time);
  drawRoundBox(ctx, state);
}

function drawTurnStrip(ctx, state, time) {
  const rows = queueStrip(state);
  const active = currentActor(state);
  const x0 = 290;
  const pitch = 58;
  rows.forEach((row, i) => {
    const x = x0 + i * pitch;
    const y = 15;
    const isActive = row.status === 'active';
    const dim = row.status === 'done';
    ctx.save();
    ctx.globalAlpha = dim ? 0.42 : 1;
    box(ctx, x, isActive ? y - 3 : y, 52, 54, 5, isActive ? '#1c2634' : '#111924',
      isActive ? C.amber : 'rgba(49,68,90,0.8)', isActive ? 1.8 : 1);
    ctx.fillStyle = row.unit.side === 'ash' ? ASH_TINT : RAIDER_TINT;
    ctx.fillRect(x + 1, y + (isActive ? 51 : 54) - 3, 4, 3);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = dim ? 0.42 : 1;
    drawGlyph(ctx, row.unit.glyph, x + 26, y + 26 + (isActive ? -3 : 0), 8,
      row.unit.side === 'ash' ? C.amber : '#e08884');
    label(ctx, shortName(row.unit).slice(0, 8), x + 26, y + 46 + (isActive ? -3 : 0), {
      font: sans(8.5, 700), fill: row.unit.side === 'ash' ? '#f4d3a2' : '#e3a9a6', align: 'center',
    });
    if (isActive) {
      ctx.fillStyle = C.amber;
      ctx.beginPath();
      ctx.moveTo(x + 20, y - 8);
      ctx.lineTo(x + 32, y - 8);
      ctx.lineTo(x + 26, y - 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    addHit('unit', x, y, 52, 54, { unit: row.unit.id });
  });
  const nx = x0 + rows.length * pitch + 12;
  ctx.fillStyle = 'rgba(49,68,90,0.9)';
  ctx.fillRect(nx - 8, 18, 1, 48);
  const next = peekNext(state);
  if (next) {
    box(ctx, nx + 4, 15, 52, 54, 5, '#0d141d', 'rgba(49,68,90,0.55)');
    ctx.save();
    ctx.globalAlpha = 0.6;
    drawGlyph(ctx, next.glyph, nx + 30, 41, 8, next.side === 'ash' ? C.amber : '#e08884');
    label(ctx, 'NEXT', nx + 30, 62, { font: sans(8, 700), fill: C.faint, align: 'center', spacing: 1 });
    ctx.restore();
  }
  label(ctx, 'TURN ORDER', 290, 12, { font: sans(8, 700), fill: 'rgba(95,111,133,0.9)', spacing: 1.6 });
}

function drawRoundBox(ctx, state) {
  const x = 866;
  const w = 390;
  box(ctx, x, 12, w, 58, 6, '#111924', 'rgba(49,68,90,0.85)');
  label(ctx, 'ROUND', x + 16, 32, { font: sans(9, 700), fill: C.faint, spacing: 2 });
  label(ctx, String(state.round), x + 16, 58, { font: mono(24, 800), fill: C.ink });
  ctx.save();
  ctx.font = mono(24, 800);
  const numberWidth = ctx.measureText(String(state.round)).width;
  ctx.restore();
  label(ctx, `/ ${state.maxRounds}`, x + 16 + numberWidth + 8, 58, { font: mono(12, 700), fill: C.faint });
  // twelve ticks: one per round of the night
  for (let i = 0; i < state.maxRounds; i += 1) {
    const tx = x + 108 + i * 9;
    const spent = i < state.round - 1;
    const now = i === state.round - 1;
    ctx.fillStyle = spent ? 'rgba(242,168,74,0.3)' : now ? C.amber : 'rgba(49,68,90,0.9)';
    ctx.fillRect(tx, 44, 6, now ? 9 : 5);
  }
  label(ctx, 'BEFORE TURN 12', x + 108, 30, { font: sans(9, 700), fill: C.faint, spacing: 1.4 });
  const left = raidersLeft(state);
  label(ctx, `RAIDERS  ${left}`, x + w - 16, 30, { font: sans(9, 700), fill: C.faint, align: 'right', spacing: 1.4 });
  for (let i = 0; i < 5; i += 1) {
    const px = x + w - 16 - (4 - i) * 18 - 10;
    const alive = i < left;
    ctx.save();
    ctx.translate(px + 5, 45);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = alive ? 'rgba(201,80,77,0.85)' : 'rgba(49,68,90,0.55)';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
}

// ------------------------------------------------------------------ side panel

export function drawPanel(ctx, state, time) {
  const P = PANEL;
  box(ctx, P.x, P.y, P.w, P.h, 9, 'rgba(10,15,22,0.9)', 'rgba(49,68,90,0.7)');
  drawObjective(ctx, state);
  const unit = selectedUnit(state) ?? currentActor(state);
  if (unit) drawUnitCard(ctx, state, unit);
  if (state.intents) {
    drawIntentPanel(ctx, state);
  } else {
    drawMiddlePanel(ctx, state, unit);
    drawAbilityRow(ctx, state, unit);
  }
  drawLog(ctx, state);
  drawEndTurn(ctx, state, time);
}

function drawObjective(ctx, state) {
  const x = PANEL.x + 1;
  const y = PANEL.y + 1;
  const w = PANEL.w - 2;
  const done = raidersLeft(state) === 0;
  box(ctx, x, y, w, 72, 8, '#131c27');
  ctx.fillStyle = done ? C.teal : C.amber;
  ctx.fillRect(x, y, 3, 72);
  label(ctx, 'OBJECTIVE', x + 18, y + 24, { font: sans(9, 700), fill: C.faint, spacing: 2.2 });
  label(ctx, 'Break the raider band', x + 18, y + 47, { font: sans(17, 700), fill: C.ink });
  label(ctx, 'Clear every raider before turn 12 ends.', x + 18, y + 63, { font: sans(11, 500), fill: C.dim });
  const left = raidersLeft(state);
  for (let i = 0; i < 5; i += 1) {
    const px = x + w - 22 - (4 - i) * 22;
    ctx.beginPath();
    ctx.arc(px, y + 38, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < left ? 'rgba(201,80,77,0.18)' : 'rgba(79,214,192,0.12)';
    ctx.fill();
    ctx.strokeStyle = i < left ? 'rgba(201,80,77,0.9)' : 'rgba(79,214,192,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawGlyph(ctx, 'axe', px, y + 38, 4, i < left ? '#e08884' : 'rgba(79,214,192,0.8)');
  }
}

function drawUnitCard(ctx, state, unit) {
  const x = PANEL.x + 1;
  const y = 180;
  const w = PANEL.w - 2;
  box(ctx, x, y, w, 104, 8, '#111924', 'rgba(49,68,90,0.7)');
  const col = unit.side === 'ash' ? C.amber : C.rust;
  ctx.beginPath();
  ctx.arc(x + 44, y + 52, 22, 0, Math.PI * 2);
  ctx.fillStyle = unit.side === 'ash' ? 'rgba(242,168,74,0.12)' : 'rgba(201,80,77,0.12)';
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  drawGlyph(ctx, unit.glyph, x + 44, y + 52, 10, col);
  label(ctx, unit.name, x + 80, y + 34, { font: sans(19, 700), fill: C.ink });
  label(ctx, `${unit.label.toUpperCase()} · ${unit.role.toUpperCase()}`, x + 80, y + 51, {
    font: sans(9.5, 700), fill: C.faint, spacing: 1.4,
  });
  if (unit === currentActor(state)) {
    box(ctx, x + w - 96, y + 20, 78, 20, 4, 'rgba(242,168,74,0.14)', 'rgba(242,168,74,0.5)');
    label(ctx, 'ACTING', x + w - 57, y + 34, { font: sans(9, 800), fill: C.amber, align: 'center', spacing: 1.6 });
  }
  const barX = x + 80;
  const barW = w - 168;
  const hp = unit.hp / unit.maxHp;
  box(ctx, barX, y + 62, barW, 10, 3, 'rgba(6,10,16,0.9)');
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.roundRect(barX, y + 62, Math.max(2, barW * hp), 10, 3);
  ctx.fill();
  if (unit.shield > 0) {
    ctx.fillStyle = C.shield;
    ctx.beginPath();
    ctx.roundRect(barX + barW - Math.min(barW * 0.5, unit.shield * 5), y + 62, Math.min(barW * 0.5, unit.shield * 5), 10, 3);
    ctx.fill();
  }
  label(ctx, `${unit.hp} / ${unit.maxHp}`, x + w - 18, y + 72, { font: mono(12, 700), fill: C.ink, align: 'right' });
  if (unit.shield > 0) {
    label(ctx, `+${unit.shield} SHIELD`, barX, y + 58, { font: sans(9, 700), fill: C.shield, spacing: 1 });
  }
  const stats = [['MOVE', unit.move], ['RANGE', unit.rng], ['ATK', unit.atk], ['SPEED', unit.spd]];
  stats.forEach(([k, v], i) => {
    const sx = x + 18 + i * 96;
    label(ctx, k, sx, y + 92, { font: sans(8.5, 700), fill: C.faint, spacing: 1.4 });
    label(ctx, String(v), sx + 52, y + 93, { font: mono(13, 800), fill: C.dim });
  });
}

function drawMiddlePanel(ctx, state, unit) {
  const x = PANEL.x + 1;
  const y = 292;
  const w = PANEL.w - 2;
  const h = 176;
  box(ctx, x, y, w, h, 8, '#0e161f', 'rgba(49,68,90,0.65)');
  const p = state.preview;
  if (p) {
    drawStrikePreview(ctx, x, y, w, p);
    return;
  }
  label(ctx, 'THE GROUND', x + 18, y + 24, { font: sans(9, 700), fill: C.faint, spacing: 2.2 });
  label(ctx, 'Hover a raider to see the strike before you commit.', x + w - 18, y + 24, {
    font: sans(10, 500), fill: C.dim, align: 'right',
  });
  const ground = [
    ['Rubble', '#3d4c5e', 'cover -30% · costs 2 to enter'],
    ['Ford', '#23616b', 'costs 2 · -10% to hit from the water'],
    ['Ridge', '#4d5f75', '+2 damage when striking from high ground'],
    ['Fire', '#a8433c', '4 damage to whoever ends an activation there'],
  ];
  ground.forEach(([name, col, effect], i) => {
    const ry = y + 44 + i * 24;
    box(ctx, x + 18, ry, 20, 17, 3, col);
    label(ctx, name, x + 48, ry + 13, { font: sans(11, 700), fill: C.ink });
    label(ctx, effect, x + 128, ry + 13, { font: sans(10.5, 500), fill: C.dim });
  });
  box(ctx, x + 18, y + 146, w - 36, 22, 4, 'rgba(242,168,74,0.10)', 'rgba(242,168,74,0.35)');
  label(ctx, 'COMBO', x + 30, y + 161, { font: sans(8.5, 800), fill: C.amber, spacing: 1.6 });
  label(ctx, 'Kindle a tile, Charge a raider into it, then Bash it back in.', x + 82, y + 161, {
    font: sans(10.5, 600), fill: '#e4d3ba',
  });
}

function abilitiesOf(unit) {
  return unit.abilities ?? [];
}

function drawStrikePreview(ctx, x, y, w, p) {
  label(ctx, 'STRIKE PREVIEW', x + 18, y + 24, { font: sans(9, 700), fill: C.faint, spacing: 2.2 });
  label(ctx, p.targetName.toUpperCase(), x + w - 18, y + 24, {
    font: sans(9.5, 700), fill: '#e3a9a6', align: 'right', spacing: 1.2,
  });
  label(ctx, String(p.dmg), x + 44, y + 96, { font: mono(48, 800), fill: C.amber, align: 'center' });
  label(ctx, 'DAMAGE', x + 44, y + 116, { font: sans(8.5, 700), fill: C.faint, align: 'center', spacing: 2 });
  label(ctx, `${p.hit}%`, x + 162, y + 88, { font: mono(26, 800), fill: p.hit >= 70 ? C.teal : '#e0b06a' });
  label(ctx, 'TO HIT', x + 162, y + 108, { font: sans(8.5, 700), fill: C.faint, spacing: 2 });
  const counter = p.counter;
  label(ctx, counter ? String(counter.dmg) : '—', x + 268, y + 88, {
    font: mono(26, 800), fill: counter ? C.rust : C.faint,
  });
  label(ctx, counter ? 'COUNTER' : 'NO COUNTER', x + 268, y + 108, {
    font: sans(8.5, 700), fill: C.faint, spacing: 1.4,
  });
  box(ctx, x + 356, y + 42, w - 374, 80, 6, 'rgba(201,80,77,0.07)', 'rgba(201,80,77,0.28)');
  const left = Math.max(0, p.targetHp - p.dmg);
  label(ctx, p.willKill ? 'LETHAL' : `SURVIVES ON ${left} HP`, x + 372, y + 66, {
    font: sans(13, 800), fill: p.willKill ? C.teal : '#e0b06a', spacing: 1.6,
  });
  label(ctx, p.willKill ? 'This shot drops them where they stand.' : 'They live through it and swing back.', x + 372, y + 86, {
    font: sans(9.5, 500), fill: C.dim,
  });
  label(ctx, `${p.targetLabel} · ${p.targetHp} HP of ${p.targetMax}`, x + 372, y + 106, {
    font: sans(9.5, 600), fill: C.faint,
  });
  label(ctx, 'DAMAGE', x + 18, y + 140, { font: sans(8.5, 800), fill: C.faint, spacing: 1.4 });
  label(ctx, p.dmgMods.length ? p.dmgMods.join('  ·  ') : 'no bonus, no cover', x + 78, y + 140, {
    font: sans(10.5, 600), fill: '#e4d3ba',
  });
  label(ctx, 'HIT', x + 18, y + 158, { font: sans(8.5, 800), fill: C.faint, spacing: 1.4 });
  label(ctx, `${p.hit}%: ${p.hitMods.length ? p.hitMods.join(', ') : 'no modifiers'}`, x + 78, y + 158, {
    font: sans(10.5, 500), fill: C.dim,
  });
  if (counter) {
    label(ctx, `A survivor counters for ${counter.dmg} at ${counter.hit}%.`, x + 78, y + 172, {
      font: sans(10, 500), fill: 'rgba(201,80,77,0.9)',
    });
  }
}

function drawAbilityRow(ctx, state, unit) {
  if (!unit) return;
  const x = PANEL.x + 1;
  const y = 472;
  const w = PANEL.w - 2;
  const ids = unit.abilities ?? [];
  ids.slice(0, 2).forEach((id, i) => {
    const ab = ABILITIES[id];
    const bw = (w - 26) / 2;
    const bx = x + i * (bw + 12);
    const armed = state.ability === id;
    box(ctx, bx, y, bw, 78, 7, armed ? 'rgba(242,168,74,0.16)' : '#111924',
      armed ? C.amber : 'rgba(49,68,90,0.75)', armed ? 1.6 : 1);
    label(ctx, ab.name, bx + 14, y + 24, { font: sans(14, 700), fill: armed ? C.amber : C.ink });
    label(ctx, ab.tag, bx + bw - 14, y + 24, { font: sans(8, 700), fill: C.faint, align: 'right', spacing: 1.4 });
    label(ctx, ab.brief, bx + 14, y + 46, { font: sans(10, 600), fill: C.dim });
    label(ctx, `range ${ab.range} · one action`, bx + 14, y + 64, { font: sans(9, 500), fill: C.faint });
    addHit('ability', bx, y, bw, 78, { ability: id });
  });
}

function drawIntentPanel(ctx, state) {
  const x = PANEL.x + 1;
  const y = 292;
  const w = PANEL.w - 2;
  box(ctx, x, y, w, 258, 8, '#0e161f', 'rgba(201,80,77,0.35)');
  label(ctx, 'ENEMY INTENT', x + 18, y + 24, { font: sans(9, 700), fill: '#d98b87', spacing: 2.2 });
  label(ctx, 'Where the band will strike', x + w - 18, y + 24, {
    font: sans(10, 500), fill: C.dim, align: 'right',
  });
  state.intents.forEach((it, i) => {
    const ry = y + 40 + i * 42;
    box(ctx, x + 12, ry, w - 24, 36, 5, i % 2 ? 'rgba(17,25,36,0.9)' : 'rgba(14,21,31,0.9)');
    drawGlyph(ctx, it.glyph, x + 34, ry + 18, 8, '#e08884');
    label(ctx, it.name, x + 54, ry + 20, { font: sans(12, 700), fill: it.elite ? '#f0b3ae' : '#e3d8d6' });
    label(ctx, it.action, x + 210, ry + 20, { font: sans(11, 600), fill: '#e0a29e' });
    label(ctx, it.targetName ? `→ ${it.targetName}` : '→ closing in', x + 360, ry + 20, {
      font: sans(10.5, 500), fill: C.dim,
    });
    label(ctx, `${it.hp}/${it.maxHp}`, x + w - 24, ry + 20, { font: mono(10, 700), fill: C.faint, align: 'right' });
  });
  label(ctx, 'Red hatching: tiles a raider can strike this round.', x + 18, y + 246, {
    font: sans(9.5, 500), fill: C.dim,
  });
}

function drawLog(ctx, state) {
  const x = PANEL.x + 1;
  const y = 560;
  const w = PANEL.w - 2;
  label(ctx, 'FIELD LOG', x + 18, y + 12, { font: sans(8.5, 700), fill: C.faint, spacing: 2 });
  const tone = { hit: C.ink, bad: '#e3a9a6', good: C.teal, miss: C.dim, plain: C.dim, fire: '#e0b06a' };
  state.log.slice(0, 3).forEach((entry, i) => {
    label(ctx, entry.text, x + 18, y + 30 + i * 16, {
      font: sans(10.5, i === 0 ? 600 : 500), fill: tone[entry.tone] ?? C.dim, alpha: i === 0 ? 1 : 0.75,
    });
  });
  if (state.log.length === 0) {
    label(ctx, 'The ford is quiet. For now.', x + 18, y + 30, { font: sans(10.5, 500), fill: C.dim });
  }
}

function drawEndTurn(ctx, state, time) {
  const x = PANEL.x + 1;
  const y = 634;
  const w = PANEL.w - 2;
  const player = state.phase === 'player' && !state.outcome;
  const label_ = state.phase === 'enemy' ? 'ENEMY TURN' : 'END TURN';
  box(ctx, x, y, w, 54, 7, player ? C.amber : 'rgba(19,28,39,0.9)',
    player ? C.amber : 'rgba(201,80,77,0.5)', 1.4);
  label(ctx, label_, x + w / 2 - 14, y + 34, {
    font: sans(15, 800), fill: player ? '#10161f' : '#e3a9a6', align: 'center', spacing: 2.4,
  });
  if (player) {
    label(ctx, 'E', x + w - 22, y + 34, { font: mono(11, 800), fill: 'rgba(16,22,31,0.7)', align: 'right' });
    addHit('endturn', x, y, w, 54);
  }
}

// ------------------------------------------------------------------ title, banners, endings

export function drawBoardFooter(ctx, state) {
  const msg = state.phase === 'enemy'
    ? 'The raiders are moving — watch the hatching.'
    : 'Click a lit tile to move · click a raider in the teal ring to strike · E ends the turn';
  label(ctx, msg, BOARD.x, 706, { font: sans(10, 500), fill: 'rgba(95,111,133,0.85)' });
}
