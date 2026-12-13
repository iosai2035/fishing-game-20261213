// Lantern Cove — catalogue data: species, spots and tackle upgrades.
// Everything here is declarative so the balance can be read at a glance:
// rarity weights are reshaped by spot, cast depth, time of day and lure tier
// in state.js (pickSpecies), while behaviour drives the reel fight in main.js.

export const SPECIES = [
  // id, name, rarity label, base weight, depth preference (0 shallow..1 deep),
  // favourite hour (24h), size range cm, coins per cm, fight strength,
  // behaviour, palette [body, belly, fin], pattern, body fullness.
  { id: 'minnow', name: 'Reed Minnow', rarity: 'Common', weight: 30, depth: 0.15, hour: 9,
    cm: [7, 14], coinPerCm: 0.5, strength: 0.35, behaviour: 'steady',
    colors: ['#9fd8c9', '#e8f6ee', '#5fae97'], pattern: 'plain', fullness: 0.32 },
  { id: 'perch', name: 'Sun Perch', rarity: 'Common', weight: 26, depth: 0.3, hour: 12,
    cm: [14, 26], coinPerCm: 0.8, strength: 0.5, behaviour: 'steady',
    colors: ['#f2b04e', '#ffe3ae', '#d97b2f'], pattern: 'stripes', fullness: 0.46 },
  { id: 'dace', name: 'Silver Dace', rarity: 'Common', weight: 22, depth: 0.35, hour: 8,
    cm: [12, 22], coinPerCm: 0.9, strength: 0.55, behaviour: 'darting',
    colors: ['#b9c9d6', '#f2f7fa', '#7d97ab'], pattern: 'plain', fullness: 0.36 },
  { id: 'trout', name: 'Copper Trout', rarity: 'Uncommon', weight: 15, depth: 0.5, hour: 7,
    cm: [24, 42], coinPerCm: 1.4, strength: 0.8, behaviour: 'darting',
    colors: ['#c96f3f', '#f6d7b8', '#8f4423'], pattern: 'spots', fullness: 0.42 },
  { id: 'bass', name: 'Lantern Bass', rarity: 'Uncommon', weight: 13, depth: 0.55, hour: 18,
    cm: [26, 48], coinPerCm: 1.6, strength: 0.95, behaviour: 'surger',
    colors: ['#4e7d5a', '#d9e8c8', '#2f5238'], pattern: 'band', fullness: 0.5 },
  { id: 'catfish', name: 'Mudwhisker', rarity: 'Uncommon', weight: 11, depth: 0.8, hour: 21,
    cm: [34, 62], coinPerCm: 1.5, strength: 1.05, behaviour: 'sinking',
    colors: ['#6b5a73', '#cbbfd4', '#463a4f'], pattern: 'plain', fullness: 0.44 },
  { id: 'koi', name: 'Ember Koi', rarity: 'Rare', weight: 7, depth: 0.4, hour: 17,
    cm: [30, 55], coinPerCm: 3.2, strength: 1.0, behaviour: 'darting',
    colors: ['#e8542f', '#fff1dd', '#b23318'], pattern: 'patches', fullness: 0.48 },
  { id: 'pike', name: 'Glass Pike', rarity: 'Rare', weight: 6, depth: 0.65, hour: 6,
    cm: [45, 78], coinPerCm: 2.8, strength: 1.25, behaviour: 'surger',
    colors: ['#7fb7a5', '#e6f4ec', '#3f7d68'], pattern: 'spots', fullness: 0.3 },
  { id: 'eel', name: 'Ribbon Eel', rarity: 'Rare', weight: 5, depth: 0.9, hour: 22,
    cm: [50, 95], coinPerCm: 2.6, strength: 1.15, behaviour: 'sinking',
    colors: ['#3d5a80', '#bcd3ea', '#22364f'], pattern: 'band', fullness: 0.2 },
  { id: 'sturgeon', name: 'Old Sturgeon', rarity: 'Epic', weight: 3, depth: 0.95, hour: 5,
    cm: [80, 140], coinPerCm: 4.5, strength: 1.55, behaviour: 'sinking',
    colors: ['#5c6650', '#d8dcc4', '#39402f'], pattern: 'plates', fullness: 0.4 },
  { id: 'moonfish', name: 'Moon Moth Fish', rarity: 'Epic', weight: 2.4, depth: 0.45, hour: 20,
    cm: [28, 46], coinPerCm: 7.5, strength: 1.2, behaviour: 'darting',
    colors: ['#c9b8e8', '#fbf6ff', '#8d74c4'], pattern: 'glow', fullness: 0.52 },
  { id: 'leviathan', name: 'Lantern Leviathan', rarity: 'Legendary', weight: 0.7, depth: 1.0, hour: 19,
    cm: [150, 230], coinPerCm: 14, strength: 1.9, behaviour: 'surger',
    colors: ['#14424f', '#9fd8d2', '#f2b04e'], pattern: 'glow', fullness: 0.38 },
];

export const SPOTS = [
  { id: 'dock', name: 'Calm Dock', blurb: 'Gentle water, forgiving fish. Learn the rhythm here.',
    unlockCost: 0, depthBonus: 0, rareBonus: 1, paletteShift: 0 },
  { id: 'jetty', name: 'Deep Jetty', blurb: 'Past the lantern posts the cove drops away. Big, wary fish.',
    unlockCost: 150, depthBonus: 0.35, rareBonus: 1.9, paletteShift: 1 },
];

// Three upgrade tracks, three tiers each. Effects are read in state.js:
// line raises the tension cap before the line snaps, lure multiplies rare
// weights, rod widens the bite reaction window and reels a little faster.
export const UPGRADES = [
  { id: 'rod', name: 'Rod', icon: 'rod', tiers: [
    { name: 'Willow Rod', cost: 0, biteWindow: 0, reelRate: 1 },
    { name: 'Split-Cane Rod', cost: 60, biteWindow: 0.18, reelRate: 1.12 },
    { name: 'Lanternwood Rod', cost: 180, biteWindow: 0.38, reelRate: 1.28 },
  ] },
  { id: 'line', name: 'Line', icon: 'line', tiers: [
    { name: 'Twine Line', cost: 0, tensionCap: 100 },
    { name: 'Braided Line', cost: 50, tensionCap: 114 },
    { name: 'Moonthread Line', cost: 160, tensionCap: 130 },
  ] },
  { id: 'lure', name: 'Lure', icon: 'lure', tiers: [
    { name: 'Bread Crumb', cost: 0, rareMul: 1 },
    { name: 'Copper Spoon', cost: 70, rareMul: 1.7 },
    { name: 'Glow Moth Lure', cost: 220, rareMul: 2.8 },
  ] },
];

export const RARITY_COLORS = {
  Common: '#b9c9d6', Uncommon: '#7fd08c', Rare: '#5ab0e8',
  Epic: '#c39af0', Legendary: '#ffc94d',
};

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// How long a hooked species keeps you waiting before the real bite, as a
// multiplier on the base wait: commons are eager, the legendary makes you
// earn it. Derived from rarity so the catalogue stays the single source.
const PATIENCE = { Common: 0.75, Uncommon: 1, Rare: 1.3, Epic: 1.6, Legendary: 2.1 };
export function bitePatience(species) {
  return PATIENCE[species.rarity] || 1;
}
