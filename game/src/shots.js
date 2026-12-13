// Lantern Cove — deterministic screenshot staging. Opening the game with
// ?shot=cast|reel|catch|log&seed=N freezes a seeded, hand-arranged moment of
// real gameplay (same renderer, same state shapes) so the entry screenshots
// are genuine renders that reproduce byte-for-byte.

import { speciesById } from './data.js';
import { spotById } from './state.js';
import { WATER_Y } from './render.js';

function demoSave(game) {
  game.save.coins = 342;
  game.save.jettyUnlocked = true;
  game.save.upgrades = { rod: 1, line: 1, lure: 1 };
  game.save.dayCatches = 7;
  game.save.dayCoins = 186;
  game.save.totalCatches = 41;
  game.save.bestDayCoins = 264;
  game.save.log = {
    minnow: { count: 9, bestCm: 13.2 },
    perch: { count: 8, bestCm: 24.6 },
    dace: { count: 6, bestCm: 20.1 },
    trout: { count: 5, bestCm: 38.4 },
    bass: { count: 4, bestCm: 45.9 },
    catfish: { count: 3, bestCm: 57.3 },
    koi: { count: 2, bestCm: 49.8 },
    pike: { count: 2, bestCm: 71.2 },
    moonfish: { count: 1, bestCm: 41.5 },
  };
}

export function applyShot(game, name) {
  demoSave(game);
  game.shotMode = true;
  game.panel = null;
  game.message = '';
  game.ripples = [
    { x: 812, age: 0.5, life: 2.4, speed: 46 },
    { x: 812, age: 1.1, life: 2.4, speed: 46 },
    { x: 640, age: 0.8, life: 2.2, speed: 38 },
  ];
  game.particles = [];

  if (name === 'cast') {
    // Mid-cast at dawn: lure arcing out over calm water, power spent.
    game.hour = 7.3;
    game.t = 14.2;
    game.phase = 'casting';
    game.power = 78;
    game.lean = 0.7;
    game.rodBend = 0.25;
    game.rodSwing = 0.3;
    game.lineTarget = { x: 838, y: 252 };
    game.bobber = { x: 838, y: 252, visible: true };
    game.prompt = 'A deep cast — now watch the bobber…';
  } else if (name === 'reel') {
    // The fight at dusk: an Ember Koi on the line, tension near the red,
    // fish thrashing at the surface as it comes in.
    game.hour = 18.7;
    game.t = 26.8;
    game.save.spot = 'jetty';
    game.spot = spotById('jetty');
    game.phase = 'reeling';
    game.lean = -0.8;
    game.rodBend = 0.92;
    game.rodSwing = 0.1;
    const koi = speciesById('koi');
    game.hooked = { species: koi, cm: 49.8, kg: 1.9, coins: 159, trophy: true };
    game.fight = { tension: 97, progress: 0.63, stamina: 0.38, slack: 0, overload: 0, surge: 0.4, elapsed: 9, strength: koi.strength };
    game.fishPos = { x: 756, y: WATER_Y + 40, len: 172 };
    game.lineTarget = { x: 682, y: WATER_Y + 32 };
    game.bobber = { x: 660, y: WATER_Y + 10, visible: false };
    game.prompt = 'Hold to reel — ease off before the red snaps the line!';
    for (let i = 0; i < 26; i++) {
      game.particles.push({
        x: 700 + (i * 37) % 130, y: WATER_Y - 6 - ((i * 53) % 58),
        vx: 0, vy: 0, r: 2 + (i % 3), life: 1,
      });
    }
    game.ripples.push({ x: 742, age: 0.35, life: 2.2, speed: 64 }, { x: 742, age: 0.9, life: 2.2, speed: 64 });
  } else if (name === 'catch') {
    // The reward card: a counted, trophy catch with the day's running worth.
    game.hour = 17.4;
    game.t = 31.5;
    game.phase = 'caught';
    game.lean = 0.2;
    game.rodBend = 0.15;
    game.rodSwing = 0;
    game.lineTarget = null;
    game.bobber = { x: 520, y: WATER_Y + 2, visible: true };
    game.hooked = null;
    game.fishPos = null;
    game.lastCatch = {
      species: speciesById('bass'), cm: 45.9, kg: 1.42, coins: 117,
      trophy: true, isBest: true, isNew: false,
    };
    game.prompt = '';
  } else if (name === 'log') {
    // The collection log at lantern-light, counts and best sizes on show.
    game.hour = 19.4;
    game.t = 38.1;
    game.phase = 'idle';
    game.lean = 0;
    game.rodBend = 0.1;
    game.rodSwing = 0;
    game.lineTarget = null;
    game.bobber = { x: 560, y: WATER_Y + 2, visible: true };
    game.panel = 'log';
    game.prompt = '';
  } else {
    game.shotMode = false;
    return false;
  }
  return true;
}
