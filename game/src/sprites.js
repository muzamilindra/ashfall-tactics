// Unit silhouettes: a shield-first Warden, a long-speared Lancer, a hooded Ember with a burning
// staff, and the raiders' axes, flasks and horned chieftain. Canvas paths only, no images.

import { BOARD, C, box, drawGlyph } from './render.js';
import { flame, hash } from './terrain.js';

const TILE = BOARD.tile;
const lerp = (a, b, t) => a + (b - a) * t;

const BODY = {
  warden: { main: '#c98c3f', trim: '#6d4a1c', flesh: '#e3e9f2' },
  lancer: { main: '#2f8578', trim: '#17453f', flesh: '#e3e9f2' },
  ember: { main: '#ddd2b5', trim: '#7a6c4e', flesh: '#2a2f38' },
  raider: { main: '#a04a45', trim: '#5b2a27', flesh: '#cbb7a4' },
  thrower: { main: '#8d4640', trim: '#4e2421', flesh: '#cbb7a4' },
  chieftain: { main: '#b8453c', trim: '#5d1f1a', flesh: '#d8c3ad' },
};

export function drawUnit(ctx, u, time) {
  if (!u.alive) return;
  let ax = u.x;
  let ay = u.y;
  if (u.anim) {
    const k = Math.min(1, u.anim.t / 200);
    const e = 1 - (1 - k) * (1 - k);
    ax = lerp(u.anim.fromX, u.x, e);
    ay = lerp(u.anim.fromY, u.y, e);
  }
  const px = BOARD.x + ax * TILE;
  const py = BOARD.y + ay * TILE;
  const cx = px + TILE / 2 + (u.shiver ?? 0);
  const gy = py + TILE - 8;
  const s = u.elite ? 1.1 : 1;
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = '#04070b';
  ctx.beginPath();
  ctx.ellipse(cx, gy + 2, 15 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const pal = BODY[u.cls] ?? BODY.raider;
  if (u.cls === 'warden') drawWarden(ctx, cx, gy, pal, s);
  else if (u.cls === 'lancer') drawLancer(ctx, cx, gy, pal, s);
  else if (u.cls === 'ember') drawEmber(ctx, cx, gy, pal, s, time);
  else if (u.cls === 'raider') drawRaider(ctx, cx, gy, pal, s);
  else if (u.cls === 'thrower') drawThrower(ctx, cx, gy, pal, s);
  else drawChieftain(ctx, cx, gy, pal, s);
  drawHpBar(ctx, u, px, py);
  drawClassBadge(ctx, u, px, py);
}

function drawWarden(ctx, cx, gy, pal, s) {
  ctx.fillStyle = '#41505f';
  ctx.fillRect(cx - 8 * s, gy - 8 * s, 6 * s, 9 * s);
  ctx.fillRect(cx + 2 * s, gy - 8 * s, 6 * s, 9 * s);
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.roundRect(cx - 9 * s, gy - 30 * s, 18 * s, 24 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cx - 9 * s, gy - 15 * s, 18 * s, 3 * s);
  ctx.fillStyle = pal.flesh;
  ctx.beginPath();
  ctx.arc(cx + 1 * s, gy - 35 * s, 5.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.arc(cx + 1 * s, gy - 37 * s, 6 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c3a4a';
  ctx.beginPath();
  ctx.roundRect(cx - 25 * s, gy - 36 * s, 14 * s, 30 * s, 4 * s);
  ctx.fill();
  ctx.strokeStyle = pal.main;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.arc(cx - 18 * s, gy - 22 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawLancer(ctx, cx, gy, pal, s) {
  ctx.strokeStyle = '#9db0c4';
  ctx.lineWidth = 2.6 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 20 * s, gy + 2);
  ctx.lineTo(cx + 20 * s, gy - 46 * s);
  ctx.stroke();
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(cx + 14 * s, gy - 52 * s);
  ctx.lineTo(cx + 25 * s, gy - 46 * s);
  ctx.lineTo(cx + 19 * s, gy - 39 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f505f';
  ctx.fillRect(cx - 6 * s, gy - 8 * s, 5 * s, 9 * s);
  ctx.fillRect(cx + 1 * s, gy - 8 * s, 5 * s, 9 * s);
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.roundRect(cx - 7 * s, gy - 30 * s, 14 * s, 23 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = pal.flesh;
  ctx.beginPath();
  ctx.arc(cx, gy - 34 * s, 5.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, gy - 38 * s);
  ctx.quadraticCurveTo(cx - 14 * s, gy - 44 * s, cx - 4 * s, gy - 41 * s);
  ctx.closePath();
  ctx.fill();
}

function drawEmber(ctx, cx, gy, pal, s, time) {
  ctx.strokeStyle = '#6d6046';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx + 14 * s, gy + 2);
  ctx.lineTo(cx + 14 * s, gy - 40 * s);
  ctx.stroke();
  const pulse = 1 + Math.sin(time * 0.003) * 0.12;
  const g = ctx.createRadialGradient(cx + 14 * s, gy - 44 * s, 0, cx + 14 * s, gy - 44 * s, 12 * s);
  g.addColorStop(0, 'rgba(255,214,150,0.95)');
  g.addColorStop(0.5, 'rgba(242,150,60,0.75)');
  g.addColorStop(1, 'rgba(242,150,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx + 14 * s, gy - 44 * s, 11 * s * pulse, 0, Math.PI * 2);
  ctx.fill();
  flame(ctx, cx + 14 * s, gy - 40 * s, 4.4 * s, 9 * s * pulse, 'rgba(255,220,160,0.95)');
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(cx - 11 * s, gy);
  ctx.lineTo(cx + 11 * s, gy);
  ctx.lineTo(cx + 6 * s, gy - 27 * s);
  ctx.lineTo(cx - 6 * s, gy - 27 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cx - 8 * s, gy - 11 * s, 16 * s, 2.5 * s);
  ctx.fillStyle = '#c9bea2';
  ctx.beginPath();
  ctx.arc(cx, gy - 32 * s, 6.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.flesh;
  ctx.beginPath();
  ctx.arc(cx - 0.5 * s, gy - 31 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawRaider(ctx, cx, gy, pal, s) {
  ctx.fillStyle = '#4b2a26';
  ctx.fillRect(cx - 7 * s, gy - 7 * s, 5 * s, 8 * s);
  ctx.fillRect(cx + 2 * s, gy - 7 * s, 5 * s, 8 * s);
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.roundRect(cx - 9 * s, gy - 27 * s, 18 * s, 21 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.fillRect(cx - 9 * s, gy - 14 * s, 18 * s, 3 * s);
  ctx.fillStyle = pal.flesh;
  ctx.beginPath();
  ctx.arc(cx + 1 * s, gy - 31 * s, 5.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6a4a3c';
  ctx.beginPath();
  ctx.moveTo(cx - 5 * s, gy - 33 * s);
  ctx.lineTo(cx + 7 * s, gy - 35 * s);
  ctx.lineTo(cx + 4 * s, gy - 27 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7a5a44';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(cx + 10 * s, gy - 2);
  ctx.lineTo(cx + 16 * s, gy - 33 * s);
  ctx.stroke();
  ctx.fillStyle = '#c7ccd4';
  ctx.beginPath();
  ctx.moveTo(cx + 11 * s, gy - 36 * s);
  ctx.lineTo(cx + 24 * s, gy - 30 * s);
  ctx.lineTo(cx + 13 * s, gy - 23 * s);
  ctx.closePath();
  ctx.fill();
}

function drawThrower(ctx, cx, gy, pal, s) {
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(cx - 10 * s, gy);
  ctx.lineTo(cx + 10 * s, gy);
  ctx.lineTo(cx + 6 * s, gy - 26 * s);
  ctx.lineTo(cx - 6 * s, gy - 26 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = pal.flesh;
  ctx.beginPath();
  ctx.arc(cx, gy - 31 * s, 5.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.trim;
  ctx.beginPath();
  ctx.arc(cx, gy - 32 * s, 6 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(cx + 13 * s, gy - 24 * s, 0, cx + 13 * s, gy - 24 * s, 8 * s);
  g.addColorStop(0, 'rgba(255,196,120,0.95)');
  g.addColorStop(1, 'rgba(242,150,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx + 13 * s, gy - 24 * s, 8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,168,74,0.55)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([2, 3]);
  ctx.beginPath();
  ctx.arc(cx + 13 * s, gy - 24 * s, 9 * s, -1.1, 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawChieftain(ctx, cx, gy, pal, s) {
  ctx.fillStyle = '#3d2422';
  ctx.fillRect(cx - 11 * s, gy - 10 * s, 7 * s, 11 * s);
  ctx.fillRect(cx + 4 * s, gy - 10 * s, 7 * s, 11 * s);
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.roundRect(cx - 13 * s, gy - 33 * s, 26 * s, 26 * s, 6 * s);
  ctx.fill();
  ctx.fillStyle = '#3a1d1a';
  ctx.beginPath();
  ctx.roundRect(cx - 16 * s, gy - 34 * s, 7 * s, 9 * s, 3 * s);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(cx + 9 * s, gy - 34 * s, 7 * s, 9 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = pal.flesh;
  ctx.beginPath();
  ctx.arc(cx, gy - 38 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e6dcc6';
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, gy - 41 * s);
  ctx.quadraticCurveTo(cx - 12 * s, gy - 50 * s, cx - 4 * s, gy - 50 * s);
  ctx.moveTo(cx + 6 * s, gy - 41 * s);
  ctx.quadraticCurveTo(cx + 12 * s, gy - 50 * s, cx + 4 * s, gy - 50 * s);
  ctx.stroke();
  ctx.strokeStyle = '#8a6a4a';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(cx + 13 * s, gy + 1);
  ctx.lineTo(cx + 18 * s, gy - 30 * s);
  ctx.stroke();
  ctx.fillStyle = '#d3d8de';
  ctx.beginPath();
  ctx.moveTo(cx + 12 * s, gy - 33 * s);
  ctx.lineTo(cx + 27 * s, gy - 26 * s);
  ctx.lineTo(cx + 15 * s, gy - 18 * s);
  ctx.closePath();
  ctx.fill();
}

function drawHpBar(ctx, u, px, py) {
  const w = TILE - 20;
  const x = px + 10;
  const y = py + 6;
  const hp = Math.max(0, u.hp / u.maxHp);
  box(ctx, x - 1, y - 1, w + 2, 6, 2.5, 'rgba(4,8,13,0.9)');
  ctx.fillStyle = u.side === 'ash' ? C.amber : C.rust;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(1, w * hp), 4, 2);
  ctx.fill();
  if (u.shield > 0) {
    const sw = Math.min(w * 0.6, u.shield * 4);
    ctx.fillStyle = C.shield;
    ctx.beginPath();
    ctx.roundRect(x + w - sw, y, sw, 4, 2);
    ctx.fill();
  }
}

function drawClassBadge(ctx, u, px, py) {
  const cx = px + TILE - 13;
  const cy = py + TILE - 13;
  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,13,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = u.side === 'ash' ? 'rgba(242,168,74,0.75)' : 'rgba(201,80,77,0.75)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  drawGlyph(ctx, u.glyph, cx, cy, 4.4, u.side === 'ash' ? C.amber : '#e08884');
}

