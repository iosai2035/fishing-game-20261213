// Lantern Cove — game state, seeded randomness, persistence and the pure
// maths of the fight (kept side-effect free so it can be unit-checked in Node).

import { SPECIES, SPOTS, UPGRADES } from './data.js';

// Small deterministic PRNG (mulberry32). Screenshot mode seeds it so staged
// scenes render identically every time; normal play seeds from the clock.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// ---- tackle helpers -------------------------------------------------------
export function tierOf(save, trackId) {
  const track = UPGRADES.find((u) => u.id === trackId);
  return track.tiers[clamp(save.upgrades[trackId] || 0, 0, track.tiers.length - 1)];
}
export const tensionCap = (save) => tierOf(save, 'line').tensionCap;
export const biteWindowBonus = (save) => tierOf(save, 'rod').biteWindow;
export const reelRate = (save) => tierOf(save, 'rod').reelRate;
export const rareMul = (save) => tierOf(save, 'lure').rareMul;

// ---- species selection ----------------------------------------------------
// Weight = base × depth fit × time-of-day fit × spot rarity × lure, where the
// lure/spot multipliers only lift Uncommon-and-better fish so commons stay
// common. depth is 0..1 from the cast; hour is the in-game clock.
export function speciesWeights({ spot, depth, hour, lureMul }) {
  return SPECIES.map((s) => {
    const depthFit = Math.exp(-Math.pow((depth - s.depth) * 2.1, 2)) + 0.06;
    const hourGap = Math.min(Math.abs(hour - s.hour), 24 - Math.abs(hour - s.hour));
    const hourFit = 0.45 + 0.55 * Math.exp(-Math.pow(hourGap / 4.5, 2));
    const rareLift = s.rarity === 'Common' ? 1 : spot.rareBonus * lureMul;
    return s.weight * depthFit * hourFit * rareLift;
  });
}

export function pickSpecies(rng, ctx) {
  const weights = speciesWeights(ctx);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[SPECIES.length - 1];
}

// Size rolls on a curve biased small; the top few percent are "trophy" fish
// worth a bonus. Weight follows a length-cubed condition factor.
export function rollCatch(rng, species) {
  const [lo, hi] = species.cm;
  const t = Math.pow(rng(), 1.6);
  const cm = Math.round((lo + (hi - lo) * t) * 10) / 10;
  const kg = Math.round(Math.pow(cm / 100, 3) * 11 * (0.8 + rng() * 0.5) * 100) / 100;
  const trophy = t > 0.9;
  const coins = Math.max(2, Math.round(cm * species.coinPerCm * (trophy ? 1.6 : 1)));
  return { species, cm, kg, coins, trophy };
}

// ---- the reel fight -------------------------------------------------------
// One step of the hybrid tension/stamina model. Pure: takes a fight object,
// returns a new one plus an outcome flag. Holding reels the fish in and
// raises tension; releasing eases tension but lets the fish recover ground.
// Surges (scheduled by main.js per behaviour) spike tension while they last.
export function stepFight(fight, dt, holding, cap, rateMul = 1) {
  const f = { ...fight };
  const surge = f.surge > 0 ? 1 : 0;
  if (holding) {
    f.progress += dt * 0.16 * rateMul * (1.25 - f.strength * 0.28) * (surge ? 0.35 : 1);
    f.tension += dt * (26 + f.strength * 17 + surge * 34);
    // Stronger fish tire slower; keeping tension high wears any fish faster.
    f.stamina -= dt * ((0.19 / (0.6 + f.strength * 0.55)) + (f.tension > 70 ? 0.09 : 0));
    f.slack = Math.max(0, f.slack - dt * 2.2);
  } else {
    f.tension -= dt * 46;
    f.progress -= dt * 0.028 * f.strength;
    f.stamina = Math.min(1, f.stamina + dt * 0.045);
    f.slack += f.tension < 14 ? dt * 0.55 : -dt * 1.4;
  }
  f.tension = clamp(f.tension, 0, cap + 45);
  f.progress = clamp(f.progress, 0, 1);
  f.stamina = clamp(f.stamina, 0, 1);
  f.slack = clamp(f.slack, 0, 1);
  // The line only snaps after sustained overload, so a brief spike into the
  // red is a warning, not an instant loss — easing off saves you.
  f.overload = f.tension > cap ? f.overload + dt : Math.max(0, f.overload - dt * 2);
  let outcome = null;
  if (f.overload > 0.55) outcome = 'snapped';
  else if (f.slack >= 1) outcome = 'slack';
  else if (f.progress >= 1 || (f.stamina <= 0 && f.progress > 0.72)) outcome = 'landed';
  else if (f.progress <= 0.02 && f.elapsed > 6) outcome = 'escaped';
  f.elapsed += dt;
  return { fight: f, outcome };
}

export function newFight(species) {
  return {
    tension: 34, progress: 0.16, stamina: 1, slack: 0, overload: 0,
    surge: 0, elapsed: 0, strength: species.strength,
  };
}

// ---- save / persistence ---------------------------------------------------
const SAVE_KEY = 'lantern-cove-v1';

export function freshSave() {
  return {
    coins: 25, spot: 'dock', jettyUnlocked: false,
    upgrades: { rod: 0, line: 0, lure: 0 },
    log: {},           // speciesId -> { count, bestCm }
    totalCatches: 0, dayCatches: 0, dayCoins: 0, bestDayCoins: 0,
  };
}

export function loadSave(storage) {
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    const base = freshSave();
    return {
      ...base, ...parsed,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      log: parsed.log || {},
    };
  } catch {
    return freshSave();
  }
}

export function storeSave(storage, save) {
  try { if (storage) storage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ }
}

// Record a landed fish; returns whether it set a personal best for its kind.
export function recordCatch(save, caught) {
  const entry = save.log[caught.species.id] || { count: 0, bestCm: 0 };
  const isBest = caught.cm > entry.bestCm;
  entry.count += 1;
  entry.bestCm = Math.max(entry.bestCm, caught.cm);
  save.log[caught.species.id] = entry;
  save.coins += caught.coins;
  save.totalCatches += 1;
  save.dayCatches += 1;
  save.dayCoins += caught.coins;
  save.bestDayCoins = Math.max(save.bestDayCoins, save.dayCoins);
  return isBest;
}

export function spotById(id) {
  return SPOTS.find((s) => s.id === id) || SPOTS[0];
}
