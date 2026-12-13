// Everything on the canvas: the frame, the board, terrain art, unit silhouettes, range overlays,
// threat shading and floating numbers. One dark palette, amber and teal accents, no images.

import { terrainAt, key } from './grid.js';
import { drawTerrain, drawFallen, hash } from './terrain.js';

export const W = 1280;
export const H = 720;
export const BOARD = { x: 48, y: 104, tile: 58 };
export const PANEL = { x: 658, y: 100, w: 598, h: 600 };

export const C = {
  void: '#06080c', ink: '#e6edf7', dim: '#93a2b6', faint: '#5f6f85',
  panel: '#0e141d', panelHi: '#131c27', line: '#22303f', lineHi: '#31445a',
  amber: '#f2a84a', amberDeep: '#b87b32', teal: '#4fd6c0', tealDeep: '#2f8a7e',
  rust: '#c9504d', rustDeep: '#7c332f', ivory: '#e8dfc8', shield: '#8fb8e8',
};

export const sans = (px, weight = 600) => `${weight} ${px}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
export const mono = (px, weight = 700) => `${weight} ${px}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

const TILE = BOARD.tile;

export function tileXY(x, y) {
  return { px: BOARD.x + x * TILE, py: BOARD.y + y * TILE };
}

export function tileAtPoint(mx, my) {
  const x = Math.floor((mx - BOARD.x) / TILE);
  const y = Math.floor((my - BOARD.y) / TILE);
  return x >= 0 && x < 10 && y >= 0 && y < 10 ? { x, y } : null;
}

const lerp = (a, b, t) => a + (b - a) * t;

export function label(ctx, str, x, y, { font = sans(12), fill = C.ink, align = 'left', spacing = 0, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (spacing && 'letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function box(ctx, x, y, w, h, r, fill, stroke, lw = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

/** The page behind everything: deep void, a cold glow under the board, drifting cinders. */
export function drawBackdrop(ctx, time) {
  ctx.fillStyle = C.void;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(340, 380, 40, 340, 380, 660);
  glow.addColorStop(0, 'rgba(38,58,82,0.55)');
  glow.addColorStop(0.55, 'rgba(16,24,34,0.32)');
  glow.addColorStop(1, 'rgba(6,8,12,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.fillStyle = 'rgba(242,168,74,0.7)';
  for (let i = 0; i < 26; i += 1) {
    const seed = hash(i, 3);
    const drift = (time * 0.000012 * (0.4 + seed) + seed) % 1;
    const y = 700 - drift * 720;
    const x = 40 + hash(i, 7) * 1200 + Math.sin(time * 0.0004 + i) * 12;
    ctx.globalAlpha = 0.05 + 0.1 * (1 - drift) * seed;
    ctx.beginPath();
    ctx.arc(x, y, 1 + seed * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBoard(ctx, state, time) {
  const x = BOARD.x;
  const y = BOARD.y;
  const w = TILE * 10;
  const h = TILE * 10;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#0a1018';
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 20, w + 40, h + 40, 9);
  ctx.fill();
  ctx.restore();
  // The map edge: a hatched band, so the board ends where the world does.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 20, w + 40, h + 40, 9);
  ctx.clip();
  ctx.strokeStyle = 'rgba(126,158,192,0.10)';
  ctx.lineWidth = 5;
  for (let i = -h - 40; i < w + 40; i += 15) {
    ctx.beginPath();
    ctx.moveTo(x - 20 + i, y - 20);
    ctx.lineTo(x - 20 + i + h + 40, y + h + 20);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = C.lineHi;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 5);
  ctx.stroke();
  ctx.fillStyle = '#0b121a';
  ctx.fillRect(x, y, w, h);
  for (let ty = 0; ty < 10; ty += 1) {
    for (let tx = 0; tx < 10; tx += 1) drawTile(ctx, state, tx, ty, time);
  }
  ctx.strokeStyle = 'rgba(150,180,210,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
  for (let i = 0; i < 10; i += 1) {
    const p = tileXY(i, 0);
    label(ctx, 'ABCDEFGHIJ'[i], p.px + TILE / 2, y - 9, { font: mono(9, 600), fill: 'rgba(147,162,182,0.5)', align: 'center' });
    label(ctx, String(i + 1), x - 12, p.py + TILE / 2 + 3, { font: mono(9, 600), fill: 'rgba(147,162,182,0.5)', align: 'right' });
  }
  for (const f of state.fallen) drawFallen(ctx, f);
}

function drawTile(ctx, state, tx, ty, time) {
  const p = tileXY(tx, ty);
  const t = terrainAt(state, tx, ty);
  const alt = (tx + ty) % 2 === 0;
  const bases = {
    ash: alt ? '#131b25' : '#111821',
    rubble: alt ? '#161e29' : '#141b25',
    ford: alt ? '#0e1e29' : '#0c1a24',
    ridge: alt ? '#1c2634' : '#19222f',
    fire: alt ? '#1e1519' : '#1a1216',
  };
  ctx.fillStyle = bases[t.id] ?? bases.ash;
  ctx.fillRect(p.px, p.py, TILE, TILE);
  ctx.strokeStyle = 'rgba(120,150,185,0.07)';
  ctx.lineWidth = 1;
  ctx.strokeRect(p.px + 0.5, p.py + 0.5, TILE - 1, TILE - 1);
  drawTerrain(ctx, t.id, p, tx, ty, time);
}

/** The little badge that says which class a body is. */
export function drawGlyph(ctx, kind, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, s * 0.28);
  ctx.beginPath();
  if (kind === 'shield') {
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.85, -s * 0.45);
    ctx.lineTo(s * 0.62, s * 0.55);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.62, s * 0.55);
    ctx.lineTo(-s * 0.85, -s * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'spear') {
    ctx.moveTo(-s * 0.7, s * 0.85);
    ctx.lineTo(s * 0.45, -s * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.9);
    ctx.lineTo(s, -s * 0.9);
    ctx.lineTo(s * 0.45, -s * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'flame') {
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.9, 0, s * 0.3, s * 0.8);
    ctx.quadraticCurveTo(0, s * 1.1, -s * 0.3, s * 0.8);
    ctx.quadraticCurveTo(-s * 0.9, 0, 0, -s);
    ctx.fill();
  } else if (kind === 'axe') {
    ctx.moveTo(-s * 0.5, s);
    ctx.lineTo(s * 0.2, -s * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.lineTo(s * 0.95, -s * 0.5);
    ctx.lineTo(s * 0.15, -s * 0.1);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'flask') {
    ctx.arc(0, s * 0.3, s * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-s * 0.22, -s, s * 0.44, s * 0.8);
  } else {
    ctx.moveTo(-s, s * 0.6);
    ctx.lineTo(-s * 0.6, -s * 0.9);
    ctx.lineTo(-s * 0.15, s * 0.1);
    ctx.lineTo(0, -s);
    ctx.lineTo(s * 0.2, s * 0.1);
    ctx.lineTo(s * 0.6, -s * 0.9);
    ctx.lineTo(s, s * 0.6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- overlays

function boundary(ctx, keys, color, lw, dash) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  for (const k of keys) {
    const [x, y] = k.split(',').map(Number);
    const p = tileXY(x, y);
    if (!keys.has(key(x, y - 1))) {
      ctx.moveTo(p.px + 2, p.py + 2);
      ctx.lineTo(p.px + TILE - 2, p.py + 2);
    }
    if (!keys.has(key(x, y + 1))) {
      ctx.moveTo(p.px + 2, p.py + TILE - 2);
      ctx.lineTo(p.px + TILE - 2, p.py + TILE - 2);
    }
    if (!keys.has(key(x - 1, y))) {
      ctx.moveTo(p.px + 2, p.py + 2);
      ctx.lineTo(p.px + 2, p.py + TILE - 2);
    }
    if (!keys.has(key(x + 1, y))) {
      ctx.moveTo(p.px + TILE - 2, p.py + 2);
      ctx.lineTo(p.px + TILE - 2, p.py + TILE - 2);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function wash(ctx, keys, fill) {
  ctx.fillStyle = fill;
  for (const k of keys) {
    const [x, y] = k.split(',').map(Number);
    const p = tileXY(x, y);
    ctx.fillRect(p.px + 2, p.py + 2, TILE - 4, TILE - 4);
  }
}

export function drawMoveRange(ctx, keys) {
  if (!keys || keys.size === 0) return;
  wash(ctx, keys, 'rgba(242,168,74,0.14)');
  boundary(ctx, keys, 'rgba(242,168,74,0.55)', 1.6);
}

export function drawAttackRange(ctx, keys, faint = false) {
  if (!keys || keys.size === 0) return;
  wash(ctx, keys, faint ? 'rgba(79,214,192,0.05)' : 'rgba(79,214,192,0.10)');
  boundary(ctx, keys, faint ? 'rgba(79,214,192,0.28)' : 'rgba(79,214,192,0.55)', 1.5, [5, 4]);
}

export function drawThreat(ctx, keys) {
  if (!keys) return;
  for (const k of keys) {
    const [x, y] = k.split(',').map(Number);
    const p = tileXY(x, y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.px + 2, p.py + 2, TILE - 4, TILE - 4);
    ctx.clip();
    ctx.fillStyle = 'rgba(201,80,77,0.13)';
    ctx.fillRect(p.px, p.py, TILE, TILE);
    ctx.strokeStyle = 'rgba(201,80,77,0.26)';
    ctx.lineWidth = 1.4;
    for (let i = -TILE; i < TILE; i += 9) {
      ctx.beginPath();
      ctx.moveTo(p.px + i, p.py + TILE);
      ctx.lineTo(p.px + i + TILE, p.py);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawPath(ctx, path, color = C.amber) {
  if (!path || path.length < 2) return;
  ctx.save();
  ctx.fillStyle = color;
  for (let i = 0; i < path.length - 1; i += 1) {
    const p = tileXY(path[i].x, path[i].y);
    ctx.globalAlpha = 0.25 + (0.5 * i) / path.length;
    ctx.beginPath();
    ctx.arc(p.px + TILE / 2, p.py + TILE / 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const end = tileXY(path[path.length - 1].x, path[path.length - 1].y);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(end.px + TILE / 2, end.py + TILE / 2, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawTargetMark(ctx, x, y, color = C.rust) {
  const p = tileXY(x, y);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  const c = 12;
  const o = 4;
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const bx = p.px + sx * (TILE - o * 2) + o;
    const by = p.py + sy * (TILE - o * 2) + o;
    ctx.beginPath();
    ctx.moveTo(bx + (sx ? -c : c), by);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by + (sy ? -c : c));
    ctx.stroke();
  }
  ctx.restore();
}

export function drawActiveRing(ctx, unit, time) {
  if (!unit) return;
  const p = tileXY(unit.x, unit.y);
  const pulse = 0.55 + Math.sin(time * 0.005) * 0.18;
  ctx.save();
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.roundRect(p.px + 1, p.py + 1, TILE - 2, TILE - 2, 4);
  ctx.stroke();
  ctx.globalAlpha = Math.min(1, pulse + 0.25);
  ctx.fillStyle = C.amber;
  ctx.beginPath();
  ctx.moveTo(p.px + TILE / 2 - 5, p.py - 2);
  ctx.lineTo(p.px + TILE / 2 + 5, p.py - 2);
  ctx.lineTo(p.px + TILE / 2, p.py + 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFx(ctx, state) {
  for (const f of state.fx) {
    const p = tileXY(f.x, f.y);
    const k = Math.min(1, f.t / f.dur);
    const alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    const rise = k * 26;
    const tone = {
      dmg: '#ff9a8a', fire: '#ffbe6a', heal: '#8bf0b0', shield: '#a9c9ff',
      miss: '#c3cfdd', mark: '#f2d06a',
    }[f.tone] ?? '#ffffff';
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = mono(f.text.length > 4 ? 11 : 17, 800);
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4,7,11,0.85)';
    ctx.strokeText(f.text, p.px + TILE / 2, p.py + 24 - rise);
    ctx.fillStyle = tone;
    ctx.fillText(f.text, p.px + TILE / 2, p.py + 24 - rise);
    ctx.restore();
  }
}
