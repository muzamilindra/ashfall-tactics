// The Cinder Ford: map data, terrain rules, movement cost, pathfinding and line of sight.
// One 10x10 hand-authored board. Terrain is the whole plan here: rubble is cover, the ford is
// slow, ridges are higher ground and fire kills whatever ends its turn standing in it.

export const COLS = 10;
export const ROWS = 10;

// .  ash flat      R  rubble (cover)      ~  ford (slow)      H  ridge (height)      F  fire
export const MAP = [
  '..RR.....R',
  '..RR.R....',
  '.....~~...',
  '..H..~~.RR',
  '..H..~~.RR',
  '...R..~...',
  '.RR........',
  '.RR..F.....',
  '......~~...',
  '......~~...',
];

export const TERRAIN = {
  '.': { id: 'ash', name: 'Ash flat', cost: 1, cover: 0, elev: 0 },
  R: { id: 'rubble', name: 'Rubble', cost: 2, cover: 0.3, elev: 0, coverName: 'rubble' },
  '~': { id: 'ford', name: 'Ford', cost: 2, cover: 0, elev: 0, wet: true },
  H: { id: 'ridge', name: 'Ridge', cost: 2, cover: 0, elev: 1, blocks: true },
  F: { id: 'fire', name: 'Fire', cost: 1, cover: 0, elev: 0, burning: true },
};

export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;
export const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** The terrain of a tile, after any fire this battle has started. */
export function terrainAt(state, x, y) {
  if (!inBounds(x, y)) return TERRAIN['.'];
  const lit = state.ignited && state.ignited.get(key(x, y));
  if (lit && lit.until >= state.round) return TERRAIN.F;
  return TERRAIN[MAP[y][x]] ?? TERRAIN['.'];
}

export const moveCost = (state, x, y) => terrainAt(state, x, y).cost;
export const coverAt = (state, x, y) => terrainAt(state, x, y).cover || 0;
export const elevationAt = (state, x, y) => terrainAt(state, x, y).elev || 0;

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

/** Tile keys a unit could walk to with its remaining move points (Dijkstra, units block). */
export function reachableTiles(state, unit) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const open = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (open.length > 0) {
    let at = 0;
    for (let i = 1; i < open.length; i += 1) if (open[i].cost < open[at].cost) at = i;
    const cur = open.splice(at, 1)[0];
    if (cur.cost > (best.get(key(cur.x, cur.y))?.cost ?? Infinity)) continue;
    if (cur.cost >= unit.move) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!inBounds(nx, ny) || unitAt(state, nx, ny)) continue;
      const cost = cur.cost + moveCost(state, nx, ny);
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (cost < (best.get(k)?.cost ?? Infinity)) {
        best.set(k, { x: nx, y: ny, cost, from: key(cur.x, cur.y) });
        open.push({ x: nx, y: ny, cost });
      }
    }
  }
  best.delete(start);
  return best;
}

/** Tile keys of a unit's reachable set, for the range overlay. */
export function reachableKeys(state, unit) {
  return new Set(reachableTiles(state, unit).keys());
}

/** The tiles from a unit to a destination, both ends included; [] when unreachable. */
export function pathTo(state, unit, tx, ty) {
  if (tx === unit.x && ty === unit.y) return [];
  const reach = reachableTiles(state, unit);
  const goal = reach.get(key(tx, ty));
  if (!goal) return [];
  const path = [{ x: tx, y: ty }];
  let step = goal;
  while (step.from) {
    const [fx, fy] = step.from.split(',').map(Number);
    path.unshift({ x: fx, y: fy });
    step = reach.get(step.from);
    if (!step) break;
  }
  return path;
}

/** Every tile exactly `range` or closer from (x, y), as a set of keys. */
export function tilesWithin(state, x, y, range) {
  const out = new Set();
  for (let ty = 0; ty < ROWS; ty += 1) {
    for (let tx = 0; tx < COLS; tx += 1) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= 1 && d <= range) out.add(key(tx, ty));
    }
  }
  return out;
}

/** Union of attack rings from every tile in a set (plus the origin), for the UI. */
export function ringFrom(set, x, y, range) {
  const out = new Set();
  const origins = [[x, y], ...[...set].map((k) => k.split(',').map(Number))];
  for (const [ox, oy] of origins) {
    for (const k of tilesWithin(null, ox, oy, range)) out.add(k);
  }
  return out;
}

/** A ridge between shooter and target cuts the shot; standing on one sees over it. */
export function hasLineOfSight(state, ax, ay, bx, by) {
  if (elevationAt(state, ax, ay) > 0) return true;
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4;
  if (steps === 0) return true;
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = Math.round(ax + (bx - ax) * t);
    const y = Math.round(ay + (by - ay) * t);
    if ((x === ax && y === ay) || (x === bx && y === by)) continue;
    if (terrainAt(state, x, y).blocks) return false;
  }
  return true;
}

/** Living units of one side. */
export function sideUnits(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

/** Living units standing next to a tile, optionally of one side only. */
export function neighboursOf(state, x, y, side) {
  const out = [];
  for (const [dx, dy] of DIRS) {
    const u = unitAt(state, x + dx, y + dy);
    if (u && (!side || u.side === side)) out.push(u);
  }
  return out;
}

/** Fire on a tile, started by Kindle, burns for a while. */
export function ignite(state, x, y, rounds = 3) {
  if (!inBounds(x, y)) return;
  state.ignited.set(key(x, y), { until: state.round + rounds });
}
