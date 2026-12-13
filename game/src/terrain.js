// Terrain textures and the fallen: rubble chunks, the rippling ford, the stepped ridge, fire,
// and the crossed marks left where a unit went down. Pure canvas, deterministic per tile.

export function hash(a, b) {
  let h = Math.imul(a + 17, 374761393) + Math.imul(b + 31, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const TILE = 58;

/** Dispatch by terrain id; p is the tile's pixel corner. */
export function drawTerrain(ctx, id, p, tx, ty, time) {
  if (id === 'rubble') drawRubble(ctx, p, tx, ty);
  else if (id === 'ford') drawFord(ctx, p, tx, ty, time);
  else if (id === 'ridge') drawRidge(ctx, p);
  else if (id === 'fire') drawFire(ctx, p, time);
}

function drawRubble(ctx, p, tx, ty) {
  const chunks = [
    [10, 40, 12, 8, -8], [26, 45, 16, 9, 6], [41, 37, 11, 8, 14],
    [16, 25, 13, 9, -20], [34, 21, 10, 7, 10], [24, 33, 8, 6, 30],
  ];
  for (let i = 0; i < chunks.length; i += 1) {
    const [ox, oy, w, h, rot] = chunks[i];
    const jitter = hash(tx * 13 + i, ty * 7 + i);
    ctx.save();
    ctx.translate(p.px + ox + jitter * 3, p.py + oy);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.fillStyle = i % 2 ? '#39485a' : '#33414f';
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,205,230,0.16)';
    ctx.fillRect(-w / 2, -h / 2, w, 2);
    ctx.restore();
  }
}

function drawFord(ctx, p, tx, ty, time) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(p.px, p.py, TILE, TILE);
  ctx.clip();
  for (let i = 0; i < 3; i += 1) {
    const y = p.py + 14 + i * 15 + Math.sin(time * 0.0011 + tx * 0.6 + ty + i) * 2.2;
    ctx.strokeStyle = `rgba(79,190,196,${0.16 + i * 0.05})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let sx = 0; sx <= TILE; sx += 6) {
      const wy = y + Math.sin((sx + time * 0.03) * 0.18 + i) * 1.6;
      if (sx === 0) ctx.moveTo(p.px + sx, wy);
      else ctx.lineTo(p.px + sx, wy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawRidge(ctx, p) {
  ctx.fillStyle = '#26313f';
  ctx.beginPath();
  ctx.moveTo(p.px + 5, p.py + TILE - 5);
  ctx.lineTo(p.px + 5, p.py + 7);
  ctx.lineTo(p.px + TILE - 5, p.py + 7);
  ctx.lineTo(p.px + TILE - 5, p.py + TILE - 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(168,192,220,0.30)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.px + 6, p.py + 9);
  ctx.lineTo(p.px + TILE - 8, p.py + 9);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150,178,206,0.18)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i += 1) {
    const y = p.py + 22 + i * 11;
    ctx.beginPath();
    ctx.moveTo(p.px + 12, y + 4);
    ctx.lineTo(p.px + TILE / 2, y - 4);
    ctx.lineTo(p.px + TILE - 12, y + 4);
    ctx.stroke();
  }
}

function drawFire(ctx, p, time) {
  const cx = p.px + TILE / 2;
  const flick = Math.sin(time * 0.004 + p.px) * 2;
  const glow = ctx.createRadialGradient(cx, p.py + 40, 2, cx, p.py + 40, 30);
  glow.addColorStop(0, 'rgba(242,140,60,0.30)');
  glow.addColorStop(1, 'rgba(242,120,50,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.px - 6, p.py - 6, TILE + 12, TILE + 12);
  flame(ctx, cx - 9, p.py + 48, 9, 20 + flick, 'rgba(201,80,60,0.85)');
  flame(ctx, cx + 8, p.py + 50, 8, 16 - flick, 'rgba(201,80,60,0.75)');
  flame(ctx, cx, p.py + 50, 11, 27, 'rgba(242,150,60,0.95)');
  flame(ctx, cx, p.py + 52, 6, 15, 'rgba(255,226,160,0.95)');
}

export function flame(ctx, cx, base, w, h, color) {
  ctx.beginPath();
  ctx.moveTo(cx, base - h);
  ctx.quadraticCurveTo(cx + w, base - h * 0.35, cx + w * 0.5, base);
  ctx.quadraticCurveTo(cx, base + h * 0.12, cx - w * 0.5, base);
  ctx.quadraticCurveTo(cx - w, base - h * 0.35, cx, base - h);
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawFallen(ctx, f) {
  const px = 48 + f.x * TILE;
  const py = 104 + f.y * TILE;
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = f.side === 'ash' ? '#b87b32' : '#7c332f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 18, py + 20);
  ctx.lineTo(px + TILE - 18, py + TILE - 18);
  ctx.moveTo(px + TILE - 18, py + 20);
  ctx.lineTo(px + 18, py + TILE - 18);
  ctx.stroke();
  ctx.restore();
}
