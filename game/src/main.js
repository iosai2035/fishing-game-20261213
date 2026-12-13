// Lantern Cove — game orchestration: the four-beat fishing loop
// (cast → wait through nibbles → strike at the bite → tension/stamina reel),
// spot and shop actions, particles, and the render loop. Presentation lives
// in render.js, balance in data.js, pure fight maths in state.js.

import { SPOTS, UPGRADES, bitePatience } from './data.js';
import {
  makeRng, clamp, lerp, loadSave, storeSave, recordCatch, spotById,
  pickSpecies, rollCatch, newFight, stepFight,
  tensionCap, biteWindowBonus, reelRate, rareMul,
} from './state.js';
import { drawScene, WATER_Y, W, H } from './render.js';
import { attachInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
const rng = makeRng(seed);
const storage = (() => { try { return window.localStorage; } catch { return null; } })();

const game = {
  save: loadSave(storage),
  spot: null,               // filled below from save
  phase: 'title',           // title|idle|charging|casting|waiting|bite|reeling|caught|escaped
  panel: null,              // null|log|shop|help
  paused: false,
  shotMode: false,
  t: 0,
  hour: 7.2,                // in-game clock; a cast advances it a little
  power: 0, powerDir: 1,
  lean: 0, rodBend: 0.1, rodSwing: 0,
  bobber: { x: 560, y: WATER_Y + 2, visible: true },
  lineTarget: null,
  castFrom: null, castTo: null, castT: 0, castDepth: 0,
  waitT: 0, nibbleAt: [], biteAt: 0, nibbleDip: 0,
  hooked: null, fight: null, fishPos: null, surgeAt: 0,
  biteWindow: 0, biteT: 0,
  lastCatch: null,
  prompt: '', promptHot: false,
  message: '', messageT: 0,
  ripples: [], particles: [],
  buttons: [], grip: null, rodTip: null, sunX: 300,
  holding: false, reelClickT: 0, strainT: 0,
};
game.spot = spotById(game.save.spot);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function save() { storeSave(storage, game.save); }
function say(message) { game.message = message; game.messageT = 2.6; }
function ripple(x, speed = 44) { game.ripples.push({ x, age: 0, life: 2.4, speed }); }
function splash(x, count = 16, power = 1) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: x + (rng() - 0.5) * 26, y: WATER_Y + 2,
      vx: (rng() - 0.5) * 130 * power, vy: -(90 + rng() * 190) * power,
      r: 1.6 + rng() * 2.6, life: 0.55 + rng() * 0.4,
    });
  }
  ripple(x, 40 + power * 26);
}

// ---- phase transitions ----------------------------------------------------
function toIdle(prompt = 'Hold SPACE / press-and-hold to charge your cast') {
  game.phase = 'idle';
  game.hooked = null; game.fight = null; game.fishPos = null;
  game.lineTarget = null;
  game.bobber = { x: 560, y: WATER_Y + 2, visible: true };
  game.prompt = prompt; game.promptHot = false;
  game.rodBend = 0.1; game.rodSwing = 0; game.lean = 0;
}

function startCharge() {
  game.phase = 'charging';
  game.power = 0; game.powerDir = 1;
  game.prompt = 'Release to cast — farther means deeper, rarer fish';
}

function releaseCast() {
  const power = game.power;
  game.phase = 'casting';
  game.castT = 0;
  const tip = game.rodTip || { x: 520, y: 250 };
  game.castFrom = { x: tip.x, y: tip.y };
  // Power maps to distance; the jetty starts deeper for the same cast.
  const dist = 0.18 + (power / 100) * 0.82;
  game.castDepth = clamp(dist + game.spot.depthBonus, 0, 1);
  game.castTo = { x: 520 + dist * 620, y: WATER_Y + 2 };
  game.prompt = '';
  sfx.castWhoosh();
}

function landCast() {
  game.phase = 'waiting';
  game.bobber = { x: game.castTo.x, y: WATER_Y + 2, visible: true };
  game.lineTarget = { ...game.bobber };
  splash(game.castTo.x, 18, 0.9);
  sfx.plip();
  // Choose tonight's fish now: spot, depth, hour and lure shape the odds.
  const species = pickSpecies(rng, {
    spot: game.spot, depth: game.castDepth, hour: game.hour, lureMul: rareMul(game.save),
  });
  game.hooked = rollCatch(rng, species);
  // 1–3 false nibbles, then the real bite. Rarer fish keep you waiting.
  const nibbles = 1 + Math.floor(rng() * 3);
  game.nibbleAt = [];
  let at = 1.1 + rng() * 1.6;
  for (let i = 0; i < nibbles; i++) { game.nibbleAt.push(at); at += 1.3 + rng() * 2.1; }
  game.biteAt = at + (0.8 + rng() * 1.8) * bitePatience(species);
  game.waitT = 0;
  game.nibbleDip = 0;
  game.prompt = 'Watch the bobber… nibbles are false alarms';
  game.hour = (game.hour + 0.12) % 24;
}

function scareFish(reason) {
  sfx.escape();
  splash(game.bobber.x, 12, 0.7);
  say(reason);
  toIdle('It slipped away. Hold to cast again');
}

function startBite() {
  game.phase = 'bite';
  game.biteT = 0;
  // Easy fish give you longer; the rod upgrade widens every window.
  const easy = game.hooked.species.strength < 0.7 ? 0.45 : 0;
  game.biteWindow = 0.9 + easy + biteWindowBonus(game.save);
  game.prompt = 'BITE! Press NOW to set the hook!';
  game.promptHot = true;
  splash(game.bobber.x, 22, 1.15);
  sfx.biteAlert();
}

function hookFish() {
  game.phase = 'reeling';
  game.fight = newFight(game.hooked.species);
  game.surgeAt = 1.6 + rng() * 2;
  game.bobber.visible = false;
  game.prompt = 'Hold to reel — ease off before the red snaps the line!';
  game.promptHot = false;
  sfx.hook();
  splash(game.bobber.x, 20, 1.1);
}

function landFish() {
  const caught = game.hooked;
  const isNew = !game.save.log[caught.species.id];
  caught.isBest = recordCatch(game.save, caught);
  caught.isNew = isNew;
  game.lastCatch = caught;
  save();
  game.phase = 'caught';
  game.fishPos = null; game.fight = null; game.lineTarget = null;
  game.bobber.visible = true;
  game.prompt = '';
  splash(470, 26, 1.2);
  sfx.caught(caught.species.rarity === 'Legendary');
  sfx.coin();
}

function loseFish(outcome) {
  if (outcome === 'snapped') { sfx.snap(); say('The line snapped!'); }
  else if (outcome === 'slack') { sfx.escape(); say('Too much slack — it shook the hook'); }
  else { sfx.escape(); say('It tore free and vanished'); }
  splash(game.fishPos ? game.fishPos.x : game.bobber.x, 18, 1);
  toIdle('Hold to cast again — the cove provides');
}

// ---- per-frame updates ----------------------------------------------------
function update(dt) {
  game.t += dt;
  game.messageT = Math.max(0, game.messageT - dt);
  for (const r of game.ripples) r.age += dt;
  game.ripples = game.ripples.filter((r) => r.age < r.life);
  for (const p of game.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0 && p.y < WATER_Y + 26);
  if (game.phase === 'title' || game.panel || game.paused) return;
  game.hour = (game.hour + dt * 0.004) % 24; // slow drift through the day

  if (game.phase === 'charging') {
    game.power += game.powerDir * dt * 88;
    if (game.power >= 100) { game.power = 100; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
    game.lean = lerp(game.lean, -0.55 - game.power / 220, dt * 7);
    game.rodBend = lerp(game.rodBend, 0.25 + game.power / 160, dt * 7);
    game.rodSwing = lerp(game.rodSwing, -0.35, dt * 7);
  } else if (game.phase === 'casting') {
    game.castT += dt / 0.85;
    const t = clamp(game.castT, 0, 1);
    const x = lerp(game.castFrom.x, game.castTo.x, t);
    const y = lerp(game.castFrom.y, game.castTo.y, t) - Math.sin(t * Math.PI) * 190;
    game.bobber = { x, y, visible: true };
    game.lineTarget = { x, y };
    game.lean = lerp(game.lean, 0.75, dt * 9);
    game.rodSwing = lerp(game.rodSwing, 0.55, dt * 9);
    game.rodBend = lerp(game.rodBend, 0.2, dt * 9);
    if (game.castT >= 1) landCast();
  } else if (game.phase === 'waiting') {
    game.waitT += dt;
    game.lean = lerp(game.lean, 0.1, dt * 4);
    game.rodBend = lerp(game.rodBend, 0.14, dt * 4);
    game.rodSwing = lerp(game.rodSwing, 0, dt * 4);
    // nibble dips: shallow, brief, and absolutely not the bite
    game.nibbleDip = Math.max(0, game.nibbleDip - dt * 2.6);
    if (game.nibbleAt.length && game.waitT >= game.nibbleAt[0]) {
      game.nibbleAt.shift();
      game.nibbleDip = 1;
      ripple(game.bobber.x, 30);
      sfx.nibble();
    }
    const bob = Math.sin(game.t * 2.1) * 2.2 + game.nibbleDip * 7;
    game.bobber.y = WATER_Y + 2 + bob;
    game.lineTarget = { x: game.bobber.x, y: game.bobber.y - 8 };
    if (game.waitT >= game.biteAt) startBite();
  } else if (game.phase === 'bite') {
    game.biteT += dt;
    game.bobber.y = WATER_Y + 16 + Math.sin(game.t * 16) * 3; // dragged under
    game.lineTarget = { x: game.bobber.x, y: game.bobber.y - 6 };
    game.rodBend = lerp(game.rodBend, 0.55, dt * 10);
    if (game.biteT > game.biteWindow) scareFish('Too slow — it spat the hook');
  } else if (game.phase === 'reeling') {
    updateFight(dt);
  } else if (game.phase === 'idle' || game.phase === 'caught') {
    game.lean = lerp(game.lean, 0, dt * 4);
    game.rodBend = lerp(game.rodBend, 0.1, dt * 4);
    game.bobber.y = WATER_Y + 2 + Math.sin(game.t * 2.1) * 2.2;
  }
}

function updateFight(dt) {
  const f = game.fight;
  // Behaviour-driven surges: darters burst often and short, surgers rarely
  // and long, sinkers drag steady, steady fish barely surge at all.
  const behaviour = game.hooked.species.behaviour;
  game.surgeAt -= dt;
  if (game.surgeAt <= 0 && f.surge <= 0) {
    const table = {
      darting: [0.45, 1.1], surger: [1.15, 2.6], sinking: [0.8, 2.0], steady: [0.35, 3.4],
    }[behaviour];
    f.surge = table[0] * (0.8 + rng() * 0.5);
    game.surgeAt = table[1] * (0.75 + rng() * 0.7);
    if (behaviour === 'surger' || behaviour === 'darting') {
      splash(game.fishPos ? game.fishPos.x : game.bobber.x, 10, 0.8);
    }
  }
  f.surge = Math.max(0, f.surge - dt);
  const { fight, outcome } = stepFight(f, dt, game.holding, tensionCap(game.save), reelRate(game.save));
  game.fight = fight;
  // Fish position: drawn from the cast point toward the dock as progress
  // grows, thrashing side to side and rising to splash near the end.
  const startX = game.castTo ? game.castTo.x : 900;
  const fx = lerp(startX, 486, Math.pow(fight.progress, 0.85));
  const depthY = WATER_Y + 150 - game.castDepth * 40;
  const rise = clamp((fight.progress - 0.68) / 0.32, 0, 1);
  const fy = lerp(depthY, WATER_Y + 30, rise) + Math.sin(game.t * 6.5) * 10;
  const len = clamp(90 + game.hooked.cm * 1.7, 100, 300);
  game.fishPos = { x: fx + Math.sin(game.t * 3.1) * 16, y: fy, len };
  game.lineTarget = { x: game.fishPos.x - len * 0.46, y: fy - 4 };
  game.lean = lerp(game.lean, game.holding ? -0.7 : -0.25, dt * 6);
  game.rodBend = lerp(game.rodBend, 0.3 + (fight.tension / tensionCap(game.save)) * 0.7, dt * 8);
  if (rise > 0.55 && rng() < dt * 7) splash(game.fishPos.x, 6, 0.75);
  // audio: reel clicks while holding, pitched by tension; strain in the red
  if (game.holding) {
    game.reelClickT -= dt;
    if (game.reelClickT <= 0) {
      game.reelClickT = 0.09;
      sfx.reelClick(clamp(fight.tension / tensionCap(game.save), 0, 1));
    }
  }
  if (fight.tension > tensionCap(game.save) * 0.92) {
    game.strainT -= dt;
    if (game.strainT <= 0) { game.strainT = 0.34; sfx.strain(); }
  }
  if (outcome === 'landed') landFish();
  else if (outcome) loseFish(outcome);
}

// ---- actions --------------------------------------------------------------
function doAction(action) {
  const saveData = game.save;
  if (action === 'log' || action === 'shop' || action === 'help') {
    game.panel = game.panel === action ? null : action;
    sfx.ui();
  } else if (action === 'close') {
    game.panel = null; sfx.ui();
  } else if (action === 'spot:dock' || action === 'spot:jetty') {
    const id = action.split(':')[1];
    if (id === 'jetty' && !saveData.jettyUnlocked) {
      if (saveData.coins >= SPOTS[1].unlockCost) {
        saveData.coins -= SPOTS[1].unlockCost;
        saveData.jettyUnlocked = true;
        say('Deep Jetty unlocked!');
        sfx.buy();
      } else { say(`The jetty costs ${SPOTS[1].unlockCost} coins`); sfx.denied(); return; }
    }
    saveData.spot = id;
    game.spot = spotById(id);
    game.panel = null;
    save();
    if (game.phase !== 'reeling') toIdle(`Fishing the ${game.spot.name}. Hold to cast`);
    sfx.ui();
  } else if (action === 'unlock:jetty') {
    doAction('spot:jetty');
    if (saveData.jettyUnlocked) game.panel = 'shop';
  } else if (action.startsWith('buy:')) {
    const trackId = action.split(':')[1];
    const owned = saveData.upgrades[trackId];
    const next = UPGRADES.find((u) => u.id === trackId).tiers[owned + 1];
    if (next && saveData.coins >= next.cost) {
      saveData.coins -= next.cost;
      saveData.upgrades[trackId] = owned + 1;
      save();
      say(`${next.name} equipped!`);
      sfx.buy();
    } else sfx.denied();
  }
}
function onPress(x, y) {
  if (x >= 0) {
    const hit = input.hitButton(game.buttons, x, y);
    if (hit) { doAction(hit.action); return; }
  }
  if (game.panel) return;
  game.holding = true;
  if (game.phase === 'title') { toIdle(); sfx.ui(); return; }
  if (game.phase === 'idle' || game.phase === 'caught') startCharge();
  else if (game.phase === 'waiting') scareFish('You struck at a nibble — gone!');
  else if (game.phase === 'bite') hookFish();
  // reeling: holding is read directly by updateFight
}

function onRelease() {
  game.holding = false;
  if (game.panel) return;
  if (game.phase === 'charging') releaseCast();
}

function onKey(key) {
  if (key === 'l') doAction('log');
  else if (key === 'b') doAction('shop');
  else if (key === '?' || key === 'h') doAction('help');
  else if (key === 'escape') { game.panel = null; }
  else if (key === '1') doAction('spot:dock');
  else if (key === '2') doAction('spot:jetty');
  else if (key === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Sound off' : 'Sound on'); }
  else if (key === 'p') { game.paused = !game.paused; }
}

const input = attachInput(canvas, { press: onPress, release: onRelease, key: onKey });

// Screenshot staging (?shot=cast|reel|catch|log) freezes a seeded scene.
const shot = params.get('shot');
if (shot) applyShot(game, shot);
game.tensionCap = tensionCap(game.save);

// ---- loop -----------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!game.shotMode && !game.paused) update(dt);
  game.tensionCap = tensionCap(game.save);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless logic checks and curious judges in the console.
window.LanternCove = { game, W, H };
