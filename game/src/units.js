// Unit classes, abilities and the deployment roster for Ashfall Tactics.
// Every number the battle math reads lives in this file; combat.js and ai.js never hard-code one.

export const ASH = 'ash';
export const RAIDER = 'raider';

// base = the hit chance before terrain, elevation, flanking and spotters.
export const CLASSES = {
  warden: {
    id: 'warden', side: ASH, label: 'Warden', role: 'Bulwark', glyph: 'shield',
    hp: 16, atk: 6, def: 2, move: 4, rng: 1, spd: 5, base: 88,
    abilities: ['ward', 'bash'],
    note: 'A wall of plate. Holds a tile and refuses to give it back.',
  },
  lancer: {
    id: 'lancer', side: ASH, label: 'Lancer', role: 'Reach', glyph: 'spear',
    hp: 13, atk: 7, def: 1, move: 4, rng: 2, spd: 6, base: 84,
    abilities: ['charge', 'impale'],
    note: 'Strikes from two tiles out, where fists cannot answer.',
  },
  ember: {
    id: 'ember', side: ASH, label: 'Ember', role: 'Ranged', glyph: 'flame',
    hp: 10, atk: 6, def: 0, move: 3, rng: 4, spd: 7, base: 80,
    abilities: ['kindle', 'mark'],
    note: 'Burns the field from the ridge. Fights best beside a spotter.',
  },
  raider: {
    id: 'raider', side: RAIDER, label: 'Cinder Raider', role: 'Brawler', glyph: 'axe',
    hp: 9, atk: 5, def: 1, move: 4, rng: 1, spd: 4, base: 80,
  },
  thrower: {
    id: 'thrower', side: RAIDER, label: 'Ash Thrower', role: 'Skirmisher', glyph: 'flask',
    hp: 7, atk: 5, def: 0, move: 3, rng: 3, spd: 6, base: 76,
  },
  chieftain: {
    id: 'chieftain', side: RAIDER, label: 'Pyre Chieftain', role: 'Elite', glyph: 'crown',
    hp: 20, atk: 8, def: 2, move: 3, rng: 1, spd: 3, base: 86, elite: true,
  },
};

// target: 'ally' | 'enemy' | 'tile'. range is in tiles (Manhattan).
export const ABILITIES = {
  ward: {
    name: 'Ward', tag: 'SUPPORT', target: 'ally', range: 1, verb: 'wards',
    brief: 'Heal 8 · Shield 5',
    detail: 'Restore 8 HP and wrap a neighbour in a 5-point shield that soaks damage first.',
  },
  bash: {
    name: 'Bash', tag: 'STRIKE', target: 'enemy', range: 1, verb: 'bashed',
    brief: '4 dmg · ignores cover · shove 1',
    detail: 'Shield-first hit for 4 that ignores rubble, and knocks the target one tile back.',
  },
  charge: {
    name: 'Charge', tag: 'STRIKE', target: 'enemy', range: 2, verb: 'charged',
    brief: '5 dmg · shove 2 · +4 into fire',
    detail: 'Drive a foe two tiles back; +4 damage if the shove ends in a fire tile.',
  },
  impale: {
    name: 'Impale', tag: 'STRIKE', target: 'enemy', range: 2, verb: 'impaled',
    brief: '8 dmg · ignores cover · no counter',
    detail: 'A fixed eight-point thrust on the spear tip. Rubble cannot stop it and it draws no riposte.',
  },
  kindle: {
    name: 'Kindle', tag: 'TERRAIN', target: 'tile', range: 3, verb: 'kindled',
    brief: 'Ignite a tile for 3 rounds',
    detail: 'Set an empty tile alight. Anything that ends its activation there burns.',
  },
  mark: {
    name: 'Mark', tag: 'HEX', target: 'enemy', range: 4, verb: 'marked',
    brief: '+30% damage taken this round',
    detail: 'Paint a target with cinder ash: every Ashwatch hit on it lands 30% harder.',
  },
};

// The default deployment. The Cinder Ford runs west (Ashwatch) to east (raiders).
export const ROSTER = {
  ash: [
    { cls: 'warden', name: 'Sable', x: 3, y: 6 },
    { cls: 'lancer', name: 'Quill', x: 5, y: 7 },
    { cls: 'ember', name: 'Wick', x: 2, y: 5 },
  ],
  raider: [
    { cls: 'chieftain', name: 'Pyre Chieftain', x: 5, y: 1 },
    { cls: 'raider', name: 'Cinder Raider', x: 4, y: 3 },
    { cls: 'raider', name: 'Cinder Raider', x: 8, y: 6 },
    { cls: 'thrower', name: 'Ash Thrower', x: 6, y: 4 },
    { cls: 'thrower', name: 'Ash Thrower', x: 9, y: 2 },
  ],
};

export function createUnit(id, clsId, name, x, y) {
  const c = CLASSES[clsId];
  return {
    id, cls: clsId, name, label: c.label, role: c.role, side: c.side, glyph: c.glyph,
    x, y, hp: c.hp, maxHp: c.hp, shield: 0,
    atk: c.atk, def: c.def, move: c.move, rng: c.rng, spd: c.spd, base: c.base,
    abilities: c.abilities ?? [], elite: Boolean(c.elite),
    alive: true, acted: false, moved: false, marked: 0, anim: null,
  };
}

export function abilitiesOf(unit) {
  return (CLASSES[unit.cls].abilities ?? []).map((id) => ABILITIES[id]);
}
