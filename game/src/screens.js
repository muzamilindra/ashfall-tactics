// The full-screen moments: the title screen, the turn banner over the board, and the ending
// panel with the battle's numbers. They share the HUD's hit regions so the mouse works here too.

import { BOARD, C, sans, mono, label, box, drawGlyph } from './render.js';
import { addHit } from './ui.js';

export function drawTitle(ctx, state, time) {
  ctx.save();
  ctx.globalAlpha = 0.06;
  for (let i = 0; i <= 10; i += 1) {
    ctx.strokeStyle = C.teal;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(140 + i * 100, 60);
    ctx.lineTo(140 + i * 100, 700);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(140, 60 + i * 64);
    ctx.lineTo(1140, 60 + i * 64);
    ctx.stroke();
  }
  ctx.restore();
  label(ctx, 'A TACTICS SKIRMISH AT THE CINDER FORD', 640, 92, {
    font: sans(11, 700), fill: C.teal, align: 'center', spacing: 4,
  });
  label(ctx, 'ASHFALL', 640, 196, { font: sans(84, 800), fill: C.ink, align: 'center', spacing: 6 });
  label(ctx, 'TACTICS', 640, 268, { font: sans(84, 800), fill: C.amber, align: 'center', spacing: 14 });
  ctx.fillStyle = 'rgba(242,168,74,0.5)';
  ctx.fillRect(490, 292, 300, 2);
  label(ctx, 'Three Ashwatch hold the crossing. Five raiders come out of the smoke.', 640, 322, {
    font: sans(13, 500), fill: C.dim, align: 'center',
  });
  const cards = [
    ['shield', 'WARDEN', 'Sable', '16 HP · holds the line', 'Ward heals and shields. Bash shoves a raider back.'],
    ['spear', 'LANCER', 'Quill', '13 HP · two-tile reach', 'Charge drives foes into fire. Impale ignores cover.'],
    ['flame', 'EMBER', 'Wick', '10 HP · four-tile range', 'Kindle sets the ground alight. Mark softens armour.'],
  ];
  cards.forEach(([glyph, cls, name, stats, blurb], i) => {
    const cw = 214;
    const cx = 640 - (cw * 3 + 24 * 2) / 2 + i * (cw + 24);
    box(ctx, cx, 356, cw, 152, 8, '#0e151f', 'rgba(49,68,90,0.8)');
    ctx.fillStyle = i === 0 ? C.amber : i === 1 ? C.teal : C.ivory;
    ctx.fillRect(cx, 356, cw, 2);
    drawGlyph(ctx, glyph, cx + 34, 396, 12, i === 0 ? C.amber : i === 1 ? C.teal : C.ivory);
    label(ctx, cls, cx + 58, 392, { font: sans(12, 800), fill: C.ink, spacing: 2 });
    label(ctx, name, cx + 58, 408, { font: sans(10, 600), fill: C.dim });
    label(ctx, stats, cx + 16, 440, { font: sans(10, 700), fill: C.faint });
    wrapText(ctx, blurb, cx + 16, 460, cw - 32, 14, { font: sans(10.5, 500), fill: C.dim });
  });
  const bw = 244;
  box(ctx, 640 - bw / 2, 528, bw, 62, 8, C.amber);
  label(ctx, 'DEPLOY', 640, 566, { font: sans(18, 800), fill: '#10161f', align: 'center', spacing: 5 });
  addHit('deploy', 640 - bw / 2, 528, bw, 62);
  label(ctx, 'MOUSE  select · move · strike', 640, 620, {
    font: sans(10, 600), fill: C.faint, align: 'center', spacing: 1.4,
  });
  label(ctx, 'TAB cycle units    ARROWS cursor    ENTER confirm    E end turn', 640, 640, {
    font: sans(10, 600), fill: C.faint, align: 'center', spacing: 1.2,
  });
  label(ctx, 'ASHFALL TACTICS · one 10×10 map · twelve rounds', 640, 690, {
    font: sans(9, 600), fill: 'rgba(95,111,133,0.7)', align: 'center', spacing: 1.6,
  });
}

function wrapText(ctx, str, x, y, maxW, lh, style) {
  const words = str.split(' ');
  let line = '';
  let row = 0;
  ctx.save();
  ctx.font = style.font;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      label(ctx, line, x, y + row * lh, style);
      line = w;
      row += 1;
    } else {
      line = test;
    }
  }
  if (line) label(ctx, line, x, y + row * lh, style);
  ctx.restore();
}

export function drawBanner(ctx, state, now) {
  const b = state.banner;
  if (!b || now > b.until) return;
  const life = b.until - b.start;
  const t = (now - b.start) / life;
  const alpha = t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1;
  const tone = b.tone === 'bad' ? C.rust : C.amber;
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha) * 0.96;
  box(ctx, BOARD.x + 60, BOARD.y + 14, 460, 62, 7, 'rgba(9,14,21,0.92)', tone, 1.5);
  ctx.fillStyle = tone;
  ctx.fillRect(BOARD.x + 60, BOARD.y + 14, 4, 62);
  label(ctx, b.title, BOARD.x + 82, BOARD.y + 46, { font: sans(19, 800), fill: tone, spacing: 2.4 });
  label(ctx, b.sub, BOARD.x + 82, BOARD.y + 64, { font: sans(10.5, 500), fill: C.dim });
  ctx.restore();
}

export function drawOutcome(ctx, state) {
  if (!state.outcome) return;
  ctx.fillStyle = 'rgba(6,9,14,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  const w = 660;
  const h = 470;
  const x = (1280 - w) / 2;
  const y = 126;
  box(ctx, x, y, w, h, 12, '#0c131c', 'rgba(49,68,90,0.9)', 1.4);
  ctx.fillStyle = state.outcome === 'victory' ? C.teal : C.rust;
  ctx.fillRect(x, y, w, 3);
  const win = state.outcome === 'victory';
  label(ctx, win ? 'MAP CLEARED' : 'THE FORD IS LOST', x + w / 2, y + 52, {
    font: sans(11, 800), fill: win ? C.teal : C.rust, align: 'center', spacing: 4.5,
  });
  label(ctx, win ? 'The ford holds.' : 'The Ashwatch falls back.', x + w / 2, y + 104, {
    font: sans(38, 800), fill: C.ink, align: 'center',
  });
  label(ctx, win
    ? 'Every raider in the band is down. The crossing stays open.'
    : 'The raiders hold the crossing. What is left of the watch slips away.',
  x + w / 2, y + 132, { font: sans(12.5, 500), fill: C.dim, align: 'center' });
  const stats = [
    ['ROUNDS TAKEN', `${state.round} / ${state.maxRounds}`],
    ['UNITS LOST', String(state.stats.lost)],
    ['DAMAGE DEALT', String(state.stats.damage)],
    ['ATTACKS MADE', String(state.stats.attacks)],
    ['RAIDERS BROKEN', String(state.stats.kills)],
    ['ASHWATCH LEFT', String(state.units.filter((u) => u.alive && u.side === 'ash').length)],
  ];
  stats.forEach(([k, v], i) => {
    const sx = x + 40 + (i % 3) * 196;
    const sy = y + 190 + Math.floor(i / 3) * 74;
    box(ctx, sx, sy, 180, 60, 6, 'rgba(17,25,36,0.85)', 'rgba(49,68,90,0.6)');
    label(ctx, k, sx + 14, sy + 24, { font: sans(8.5, 700), fill: C.faint, spacing: 1.6 });
    label(ctx, v, sx + 14, sy + 47, { font: mono(20, 800), fill: C.ink });
  });
  const bw = 220;
  box(ctx, x + 40, y + h - 82, bw, 54, 8, C.amber);
  label(ctx, 'NEW BATTLE', x + 40 + bw / 2, y + h - 47, {
    font: sans(14, 800), fill: '#10161f', align: 'center', spacing: 2.2,
  });
  addHit('newbattle', x + 40, y + h - 82, bw, 54);
  box(ctx, x + 40 + bw + 14, y + h - 82, 150, 54, 8, 'rgba(17,25,36,0.9)', 'rgba(49,68,90,0.8)');
  label(ctx, 'TITLE', x + 40 + bw + 14 + 75, y + h - 47, {
    font: sans(12, 700), fill: C.dim, align: 'center', spacing: 2,
  });
  addHit('title', x + 40 + bw + 14, y + h - 82, 150, 54);
  label(ctx, win ? 'Roll a new band and hold it again.' : 'Try the crossing once more.', x + w - 40, y + h - 47, {
    font: sans(10.5, 500), fill: C.faint, align: 'right',
  });
}

