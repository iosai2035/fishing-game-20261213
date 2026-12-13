// Lantern Cove — all canvas drawing: the cove at any hour, the angler, fish,
// HUD meters and the log / shop / help panels. Pure presentation: it reads a
// view object from main.js and registers clickable buttons into view.buttons.

import { SPECIES, SPOTS, UPGRADES, RARITY_COLORS } from './data.js';
import { clamp, lerp, tierOf } from './state.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 438;
export const DOCK_Y = 472;
export const ANGLER_X = 268;

// ---- colour helpers -------------------------------------------------------
function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
function rgba(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// Sky/water palettes keyed by hour; the scene lerps between neighbours so
// dawn, noon, dusk and lantern-lit night all read as one continuous day.
const PALETTES = [
  { hour: 5, skyTop: '#2c3a5e', skyLow: '#e8906f', sun: '#ffb37a', hillFar: '#4a5a7d', hillNear: '#33455f', waterTop: '#3d6a86', waterDeep: '#17394f', glow: 0.9 },
  { hour: 8, skyTop: '#6fb3dd', skyLow: '#f6dcb4', sun: '#fff0c0', hillFar: '#7fa58c', hillNear: '#4d7a5f', waterTop: '#4d97b4', waterDeep: '#1d5a74', glow: 0.25 },
  { hour: 13, skyTop: '#4f9fd8', skyLow: '#cfeaf2', sun: '#fffbe8', hillFar: '#84b08f', hillNear: '#527f61', waterTop: '#3f9dbd', waterDeep: '#16607f', glow: 0.05 },
  { hour: 17.5, skyTop: '#5d7fb8', skyLow: '#f7c489', sun: '#ffd9a0', hillFar: '#6d7f8e', hillNear: '#42566b', waterTop: '#4a84a3', waterDeep: '#1b4a63', glow: 0.45 },
  { hour: 19.5, skyTop: '#33356b', skyLow: '#e8734d', sun: '#ff9a5c', hillFar: '#4c4a72', hillNear: '#2e3054', waterTop: '#3a5f85', waterDeep: '#142c47', glow: 1 },
  { hour: 22, skyTop: '#101736', skyLow: '#2c3a63', sun: '#e8ecff', hillFar: '#232c4d', hillNear: '#161e38', waterTop: '#22405f', waterDeep: '#0a1c30', glow: 1 },
];
export function paletteAt(hour) {
  const h = ((hour % 24) + 24) % 24;
  let a = PALETTES[PALETTES.length - 1], b = PALETTES[0];
  for (let i = 0; i < PALETTES.length; i++) {
    const cur = PALETTES[i], next = PALETTES[(i + 1) % PALETTES.length];
    const span = ((next.hour - cur.hour) + 24) % 24 || 24;
    const into = ((h - cur.hour) + 24) % 24;
    if (into <= span) { a = cur; b = next; var t = span === 0 ? 0 : into / span; break; }
  }
  const out = { hour: h };
  for (const k of ['skyTop', 'skyLow', 'sun', 'hillFar', 'hillNear', 'waterTop', 'waterDeep']) out[k] = mix(a[k], b[k], t);
  out.glow = lerp(a.glow, b.glow, t);
  out.sunT = clamp((h - 5.5) / 14, 0, 1); // sun arc across the day
  return out;
}

// ---- small drawing primitives ---------------------------------------------
export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, { size = 18, color = '#fff', align = 'left', weight = 700, font = 'Georgia, serif', shadow = true } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) { ctx.fillStyle = 'rgba(8,18,28,0.55)'; ctx.fillText(str, x + 2, y + 2); }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill = 'rgba(16,34,48,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 18);
  ctx.strokeStyle = 'rgba(255,201,77,0.5)'; ctx.lineWidth = 2; ctx.stroke();
}
function button(ctx, view, x, y, w, h, label, action, { active = false, disabled = false, size = 16 } = {}) {
  view.buttons.push({ x, y, w, h, action, disabled });
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = disabled ? 'rgba(70,84,96,0.75)' : active ? '#e8a33d' : 'rgba(24,52,72,0.9)';
  ctx.fill();
  ctx.strokeStyle = active ? '#ffe1a0' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size, align: 'center', shadow: !active, color: disabled ? '#9db2c0' : active ? '#2c1c05' : '#f4ead2' });
}
function meter(ctx, x, y, w, h, frac, color, label, valueText) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(10,24,36,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  const inner = clamp(frac, 0, 1) * (w - 6);
  if (inner > 4) { rr(ctx, x + 3, y + 3, inner, h - 6, (h - 6) / 2); ctx.fillStyle = color; ctx.fill(); }
  if (label) text(ctx, label, x, y - 13, { size: 14, color: '#ffe9bd', font: 'Verdana, sans-serif' });
  if (valueText) text(ctx, valueText, x + w, y - 13, { size: 14, align: 'right', color: '#fff', font: 'Verdana, sans-serif' });
}

// ---- fish -----------------------------------------------------------------
// One parametric fish painter for every species: body fullness, tail sweep,
// pattern and palette come from data.js, wiggle bends the spine while fighting.
export function drawFish(ctx, x, y, len, species, { flip = 1, wiggle = 0, alpha = 1, silhouette = false } = {}) {
  const [body, belly, fin] = silhouette ? ['#1c3448', '#1c3448', '#1c3448'] : species.colors;
  const hgt = len * species.fullness;
  const bend = Math.sin(wiggle) * len * 0.06;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.globalAlpha = alpha;
  if (!silhouette && species.pattern === 'glow') {
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.75);
    g.addColorStop(0, rgba(fin, 0.5)); g.addColorStop(1, rgba(fin, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, len * 0.75, 0, Math.PI * 2); ctx.fill();
  }
  // tail
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, bend * 0.4);
  ctx.quadraticCurveTo(-len * 0.66, -hgt * 0.62 + bend, -len * 0.72, -hgt * 0.74 + bend);
  ctx.quadraticCurveTo(-len * 0.58, bend, -len * 0.72, hgt * 0.74 + bend);
  ctx.quadraticCurveTo(-len * 0.66, hgt * 0.62 + bend, -len * 0.42, bend * 0.4);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, body); grad.addColorStop(0.62, body); grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.quadraticCurveTo(len * 0.18, -hgt * 0.62, -len * 0.2, -hgt * 0.34 + bend * 0.5);
  ctx.quadraticCurveTo(-len * 0.44, -hgt * 0.16 + bend * 0.4, -len * 0.46, bend * 0.4);
  ctx.quadraticCurveTo(-len * 0.44, hgt * 0.2 + bend * 0.4, -len * 0.16, hgt * 0.4 + bend * 0.5);
  ctx.quadraticCurveTo(len * 0.2, hgt * 0.6, len * 0.5, 0);
  ctx.fill();
  // patterns, clipped to the body
  if (!silhouette && species.pattern !== 'plain') {
    ctx.save(); ctx.clip();
    ctx.fillStyle = rgba(fin, 0.75);
    if (species.pattern === 'stripes') for (let i = 0; i < 5; i++) ctx.fillRect(len * (0.28 - i * 0.17), -hgt / 2, len * 0.055, hgt);
    if (species.pattern === 'band') { ctx.fillRect(-len * 0.05, -hgt / 2, len * 0.14, hgt); ctx.fillRect(len * 0.3, -hgt / 2, len * 0.07, hgt); }
    if (species.pattern === 'spots' || species.pattern === 'plates') {
      for (let i = 0; i < 14; i++) {
        const sx = len * (0.34 - (i % 7) * 0.12), sy = Math.sin(i * 2.7) * hgt * 0.26;
        ctx.beginPath(); ctx.arc(sx, sy, len * (species.pattern === 'plates' ? 0.05 : 0.032), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (species.pattern === 'patches') {
      for (const [px, py, pr] of [[0.22, -0.14, 0.16], [-0.08, 0.12, 0.2], [-0.3, -0.1, 0.13]]) {
        ctx.beginPath(); ctx.ellipse(len * px, hgt * py, len * pr, hgt * pr * 1.4, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = rgba(belly, 0.9);
      ctx.beginPath(); ctx.ellipse(len * 0.05, hgt * 0.05, len * 0.12, hgt * 0.22, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    if (species.pattern === 'glow') {
      ctx.fillStyle = rgba(fin, 0.95);
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(len * (0.3 - i * 0.13), Math.sin(i * 1.9) * hgt * 0.2, len * 0.028, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
  // dorsal + pectoral fins
  ctx.fillStyle = rgba(fin, 0.9);
  ctx.beginPath();
  ctx.moveTo(len * 0.12, -hgt * 0.42);
  ctx.quadraticCurveTo(-len * 0.08, -hgt * 0.8, -len * 0.3, -hgt * 0.3 + bend * 0.5);
  ctx.quadraticCurveTo(-len * 0.05, -hgt * 0.34, len * 0.12, -hgt * 0.42);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.12, hgt * 0.22, len * 0.13, hgt * 0.16, 0.7, 0, Math.PI * 2);
  ctx.fill();
  if (!silhouette) {
    // gill curve, eye, mouth; whiskers for the catfish
    ctx.strokeStyle = rgba(fin, 0.8); ctx.lineWidth = Math.max(1.5, len * 0.02);
    ctx.beginPath(); ctx.arc(len * 0.24, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.12, Math.max(2.2, len * 0.036), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14222e';
    ctx.beginPath(); ctx.arc(len * 0.375, -hgt * 0.12, Math.max(1.2, len * 0.021), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,34,46,0.7)';
    ctx.beginPath(); ctx.arc(len * 0.47, hgt * 0.05, len * 0.05, 0.4, 2.2); ctx.stroke();
    if (species.id === 'catfish') {
      ctx.strokeStyle = rgba(belly, 0.9); ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(len * 0.48, hgt * 0.08 * s);
        ctx.quadraticCurveTo(len * 0.72, hgt * 0.3 * s, len * 0.66, hgt * 0.62 * s);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// ---- scenery --------------------------------------------------------------
function drawSky(ctx, view, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, pal.skyTop); g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y + 2);
  // stars fade in with lantern glow (dusk/night)
  if (pal.glow > 0.55) {
    ctx.fillStyle = `rgba(255,255,240,${(pal.glow - 0.55) * 1.4})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173.3) % W, sy = (i * 97.7) % 260;
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  // sun / moon on its arc
  const sunX = lerp(150, 1130, pal.sunT);
  const sunY = 330 - Math.sin(pal.sunT * Math.PI) * 235;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  halo.addColorStop(0, pal.sun); halo.addColorStop(0.25, 'rgba(255,210,140,0.35)'); halo.addColorStop(1, 'rgba(255,210,140,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  view.sunX = sunX;
  // clouds drifting slowly
  ctx.fillStyle = 'rgba(255,252,246,0.52)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + view.t * (4 + i)) % (W + 260)) - 130;
    const cy = 56 + (i % 3) * 52;
    for (const [ox, oy, r] of [[0, 0, 30], [34, 8, 22], [-36, 9, 20], [6, -13, 24], [-14, -6, 20], [22, -4, 18]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox, cy + oy, r * 1.35, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // birds
  ctx.strokeStyle = 'rgba(30,44,60,0.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 331 + view.t * 14) % (W + 120)) - 60;
    const by = 92 + (i % 3) * 34 + Math.sin(view.t * 1.3 + i * 2) * 7;
    const flap = Math.sin(view.t * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap); ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
  // layered hills with a pine ridge
  const hill = (base, amp, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, WATER_Y + 2);
    for (let x = 0; x <= W; x += 32) {
      ctx.lineTo(x, base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * 14);
    }
    ctx.lineTo(W, WATER_Y + 2); ctx.closePath(); ctx.fill();
  };
  hill(428, 150, pal.hillFar, 1.7);
  hill(440, 92, pal.hillNear, 4.2);
  ctx.fillStyle = pal.hillNear;
  for (let i = 0; i < 26; i++) {
    const px = 40 + i * 49 + (i % 3) * 9;
    const py = 440 - Math.abs(Math.sin(px * 0.004 + 4.2)) * 92 - Math.sin(px * 0.013 + 8.4) * 14;
    const s = 15 + (i % 4) * 4;
    ctx.beginPath();
    ctx.moveTo(px, py - s * 1.7); ctx.lineTo(px - s * 0.55, py); ctx.lineTo(px + s * 0.55, py);
    ctx.closePath(); ctx.fill();
  }
}

function drawWater(ctx, view, pal) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, pal.waterTop); g.addColorStop(0.35, pal.waterDeep); g.addColorStop(1, mix('#0a2438', '#000000', 0.25));
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter path
  ctx.save();
  ctx.globalAlpha = 0.38;
  for (let i = 0; i < 30; i++) {
    const yy = WATER_Y + 8 + i * 5;
    const spread = 26 + i * 2.6;
    const xx = view.sunX + Math.sin(i * 12.9898 + Math.floor(view.t * 2.4) * 1.7) * spread;
    ctx.fillStyle = i % 3 ? 'rgba(255,224,160,0.5)' : 'rgba(255,255,255,0.65)';
    ctx.fillRect(xx, yy, 16 + (i % 4) * 7, 2.2);
  }
  ctx.restore();
  // moving surface wavelets
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const yy = WATER_Y + 6 + row * 13 + Math.sin(x * 0.03 + view.t * 2.2 + row * 1.8) * 2.4;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // underwater silhouettes drifting by (ambient life)
  for (let i = 0; i < 5; i++) {
    const dir = i % 2 ? -1 : 1;
    const fx = ((i * 389 + view.t * (11 + i * 3) * dir) % (W + 240) + W + 240) % (W + 240) - 120;
    const fy = 560 + (i % 3) * 52 + Math.sin(view.t * 0.9 + i * 2.2) * 9;
    drawFish(ctx, fx, fy, 54 + i * 9, SPECIES[i % SPECIES.length],
      { flip: dir, wiggle: view.t * 5 + i, alpha: 0.34, silhouette: true });
  }
  // weed beds + stones on the cove floor
  ctx.strokeStyle = 'rgba(46,120,92,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const wx = 430 + i * 40 + (i % 3) * 8;
    const sway = Math.sin(view.t * 1.4 + i) * 7;
    ctx.beginPath();
    ctx.moveTo(wx, H);
    ctx.quadraticCurveTo(wx + sway, H - 44, wx + sway * 1.7, H - 74 - (i % 4) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(90,110,118,0.55)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(470 + i * 96, H - 12 - (i % 3) * 6, 30 + (i % 3) * 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // ripples from casts, nibbles and splashes
  for (const r of view.ripples) {
    const a = clamp(1 - r.age / r.life, 0, 1);
    ctx.strokeStyle = `rgba(255,255,255,${a * 0.65})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, WATER_Y + 4, 8 + r.age * r.speed, (8 + r.age * r.speed) * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // splash droplets
  ctx.fillStyle = 'rgba(235,248,255,0.9)';
  for (const p of view.particles) {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawLantern(ctx, x, y, glow, t, scale = 1) {
  if (glow > 0.08) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, 86 * scale);
    g.addColorStop(0, `rgba(255,196,92,${0.75 * glow})`);
    g.addColorStop(1, 'rgba(255,196,92,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 86 * scale, 0, Math.PI * 2); ctx.fill();
  }
  const flicker = 1 + Math.sin(t * 11 + x) * 0.06;
  ctx.save(); ctx.translate(x, y); ctx.scale(scale * flicker, scale);
  ctx.fillStyle = '#3a2c20';
  ctx.fillRect(-13, -20, 26, 5); ctx.fillRect(-13, 15, 26, 5);
  ctx.fillRect(-13, -20, 3, 40); ctx.fillRect(10, -20, 3, 40);
  const flame = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
  flame.addColorStop(0, '#fff6d8'); flame.addColorStop(0.5, '#ffc94d'); flame.addColorStop(1, 'rgba(232,115,45,0.25)');
  ctx.fillStyle = flame;
  rr(ctx, -9, -15, 18, 30, 6); ctx.fill();
  ctx.restore();
}

function drawDockAndAngler(ctx, view, pal) {
  const jetty = view.save.spot === 'jetty';
  // posts + deck
  ctx.fillStyle = '#5d4430';
  for (const px of [36, 168, 308, 392]) ctx.fillRect(px, DOCK_Y, 16, H - DOCK_Y - 30);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const px of [36, 168, 308, 392]) ctx.fillRect(px + 11, DOCK_Y, 5, H - DOCK_Y - 30);
  for (let i = 0; i < 9; i++) {
    const px = i * 50 - 6;
    ctx.fillStyle = i % 2 ? '#8a6844' : '#7a5a3a';
    rr(ctx, px, DOCK_Y - 14, 46, 16, 3); ctx.fill();
    ctx.fillStyle = 'rgba(60,40,24,0.8)';
    ctx.beginPath(); ctx.arc(px + 8, DOCK_Y - 6, 2, 0, Math.PI * 2); ctx.arc(px + 38, DOCK_Y - 6, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#6b4e33'; ctx.fillRect(0, DOCK_Y + 2, 442, 10);
  // lantern posts along the dock (more of them out on the jetty)
  const posts = jetty ? [58, 196, 404] : [58, 404];
  for (const px of posts) {
    ctx.fillStyle = '#4c3826';
    ctx.fillRect(px - 4, DOCK_Y - 118, 8, 106);
    ctx.fillRect(px - 4, DOCK_Y - 122, 30, 7);
    drawLantern(ctx, px + 24, DOCK_Y - 92, pal.glow, view.t);
  }
  // bucket + tackle box props
  ctx.fillStyle = '#38618c';
  ctx.beginPath(); ctx.moveTo(118, DOCK_Y - 14); ctx.lineTo(126, DOCK_Y - 48); ctx.lineTo(162, DOCK_Y - 48); ctx.lineTo(170, DOCK_Y - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9fd8e8'; ctx.beginPath(); ctx.ellipse(144, DOCK_Y - 48, 18, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a8432f'; rr(ctx, 176, DOCK_Y - 40, 52, 27, 5); ctx.fill();
  ctx.fillStyle = '#7c2f20'; rr(ctx, 176, DOCK_Y - 40, 52, 9, 4); ctx.fill();
  ctx.strokeStyle = '#5d2418'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(202, DOCK_Y - 40, 11, Math.PI, 0); ctx.stroke();
  // reeds at the near shore
  ctx.strokeStyle = '#3f7d55'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const rx = 1150 + i * 10, sway = Math.sin(view.t * 1.6 + i * 0.8) * 6;
    ctx.beginPath(); ctx.moveTo(rx, H - 40);
    ctx.quadraticCurveTo(rx + sway, 560, rx + sway * 1.6, 492 - (i % 4) * 16); ctx.stroke();
    if (i % 3 === 0) { ctx.fillStyle = '#7a4a2a'; rr(ctx, rx + sway * 1.6 - 4, 470 - (i % 4) * 16, 8, 30, 4); ctx.fill(); }
  }
  drawAngler(ctx, view);
}

function drawAngler(ctx, view) {
  const x = ANGLER_X, feet = DOCK_Y - 14;
  const bob = Math.sin(view.t * 1.8) * 1.6;
  const lean = view.lean; // -1..1, set by phase (charging back, reeling in)
  ctx.save();
  ctx.translate(x, feet + bob);
  // shadow + legs + boots
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(4, 4, 42, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33455c'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -64); ctx.lineTo(-16, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -64); ctx.lineTo(24, -6); ctx.stroke();
  ctx.fillStyle = '#3a2c20';
  rr(ctx, -30, -12, 26, 10, 4); ctx.fill();
  rr(ctx, 12, -12, 28, 10, 4); ctx.fill();
  // torso (mustard sweater) leaning with the action
  ctx.save();
  ctx.translate(2, -62); ctx.rotate(lean * 0.14);
  ctx.fillStyle = '#d98a2b';
  rr(ctx, -21, -64, 44, 68, 16); ctx.fill();
  ctx.fillStyle = '#b96f1e'; rr(ctx, -21, -18, 44, 10, 5); ctx.fill();
  // scarf
  ctx.fillStyle = '#a8432f';
  rr(ctx, -17, -70, 38, 13, 6); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-14, -58); ctx.lineTo(-26 - lean * 8, -22); ctx.lineTo(-8, -26); ctx.closePath(); ctx.fill();
  // head + hat
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(4, -86, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2c2c34';
  ctx.beginPath(); ctx.arc(12, -88, 2.6, 0, Math.PI * 2); ctx.fill(); // eye
  ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(13, -78, 6, 0.3, 1.7); ctx.stroke(); // smile
  ctx.fillStyle = '#38618c';
  ctx.beginPath(); ctx.ellipse(3, -100, 30, 8, -0.06, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -16, -122, 40, 24, 9); ctx.fill();
  ctx.fillStyle = '#ffc94d'; rr(ctx, -16, -106, 40, 6, 3); ctx.fill();
  // arms to the rod grip
  const grip = { x: 44 + lean * 10, y: -52 };
  ctx.strokeStyle = '#d98a2b'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(14, -48); ctx.quadraticCurveTo(34, -38, grip.x, grip.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -34); ctx.quadraticCurveTo(28, -24, grip.x - 12, grip.y + 12); ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(grip.x, grip.y, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(grip.x - 12, grip.y + 12, 7, 0, Math.PI * 2); ctx.fill();
  view.grip = { x: x + 2 + grip.x, y: feet + bob - 62 + grip.y };
  ctx.restore();
  ctx.restore();
}

// Rod + line. The rod bends with charge/tension; the line sags to the bobber
// or runs taut to the fighting fish, with the lure/bobber at its end.
function drawRodAndLine(ctx, view) {
  const grip = view.grip || { x: ANGLER_X + 48, y: DOCK_Y - 128 };
  const bend = view.rodBend; // 0 relaxed .. 1 fully loaded
  const angle = -0.72 + view.rodSwing + bend * 0.34;
  const len = 235;
  const tip = { x: grip.x + Math.cos(angle) * len, y: grip.y + Math.sin(angle) * len + bend * 46 };
  const mid = { x: grip.x + Math.cos(angle) * len * 0.55, y: grip.y + Math.sin(angle) * len * 0.55 + bend * 16 };
  ctx.strokeStyle = '#5d4430'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(grip.x - Math.cos(angle) * 34, grip.y - Math.sin(angle) * 34);
  ctx.lineTo(grip.x + Math.cos(angle) * 40, grip.y + Math.sin(angle) * 40); ctx.stroke();
  ctx.strokeStyle = '#8a6844'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(grip.x, grip.y);
  ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y); ctx.stroke();
  // reel drum
  ctx.fillStyle = '#c9a24d';
  ctx.beginPath(); ctx.arc(grip.x + 6, grip.y + 16, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6d2f';
  ctx.beginPath(); ctx.arc(grip.x + 6, grip.y + 16, 5, 0, Math.PI * 2); ctx.fill();
  view.rodTip = tip;
  const target = view.lineTarget;
  if (!target) return;
  const taut = view.phase === 'reeling' || view.phase === 'bite';
  ctx.strokeStyle = taut ? 'rgba(255,240,200,0.95)' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = taut ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  const sag = taut ? 6 : 42;
  ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.max(tip.y, target.y) + sag, target.x, target.y);
  ctx.stroke();
}

function drawBobber(ctx, view) {
  const b = view.bobber;
  if (!b || !b.visible) return;
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d63c2f';
  ctx.beginPath(); ctx.arc(0, -1, 9, Math.PI, 0); ctx.fill();
  ctx.fillRect(-9, -2.5, 18, 3);
  ctx.strokeStyle = '#3a2c20'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -19); ctx.stroke();
  ctx.fillStyle = '#ffc94d';
  ctx.beginPath(); ctx.arc(0, -21, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---- HUD ------------------------------------------------------------------
function fmtClock(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function drawHud(ctx, view) {
  const save = view.save;
  // title plaque
  panel(ctx, 18, 16, 300, 74);
  text(ctx, 'Lantern Cove', 38, 42, { size: 30, color: '#ffe9bd' });
  text(ctx, view.spot.name + (save.spot === 'jetty' ? ' · deep water' : ' · calm water'),
    38, 70, { size: 15, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
  // clock + day tally
  panel(ctx, 478, 16, 324, 74);
  text(ctx, fmtClock(view.hour), 640, 42, { size: 30, align: 'center', color: '#fff' });
  text(ctx, `Day catch ${save.dayCatches} fish · ${save.dayCoins} coins`,
    640, 70, { size: 15, align: 'center', color: '#ffe9bd', font: 'Verdana, sans-serif', weight: 400 });
  // coins + menu buttons
  panel(ctx, 942, 16, 320, 74);
  ctx.fillStyle = '#ffc94d';
  ctx.beginPath(); ctx.arc(976, 44, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b97f14';
  ctx.beginPath(); ctx.arc(976, 44, 9, 0, Math.PI * 2); ctx.fill();
  text(ctx, '¢', 976, 45, { size: 15, align: 'center', color: '#ffe9bd', shadow: false });
  text(ctx, `${save.coins}`, 998, 44, { size: 26, color: '#fff' });
  text(ctx, `${save.totalCatches} landed all-time`, 998, 70,
    { size: 13, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
  button(ctx, view, 942, 100, 98, 38, 'Log (L)', 'log', { active: view.panel === 'log' });
  button(ctx, view, 1050, 100, 98, 38, 'Shop (B)', 'shop', { active: view.panel === 'shop' });
  button(ctx, view, 1158, 100, 104, 38, 'Help (?)', 'help', { active: view.panel === 'help' });
  // spot switcher
  button(ctx, view, 18, 100, 146, 38, '1 · Calm Dock', 'spot:dock', { active: save.spot === 'dock' });
  button(ctx, view, 172, 100, 146, 38,
    save.jettyUnlocked ? '2 · Deep Jetty' : `2 · Jetty (${SPOTS[1].unlockCost}¢)`,
    'spot:jetty', { active: save.spot === 'jetty' });
}

function drawPromptAndMeters(ctx, view) {
  const phase = view.phase;
  if (view.panel || phase === 'title') return;
  // contextual prompt banner
  if (view.prompt) {
    const w = Math.max(420, view.prompt.length * 11.5);
    panel(ctx, (W - w) / 2, 612, w, 52, view.promptHot ? 'rgba(122,44,20,0.94)' : 'rgba(16,34,48,0.9)');
    text(ctx, view.prompt, W / 2, 639, { size: 21, align: 'center', color: view.promptHot ? '#ffe1a0' : '#f4ead2' });
  }
  if (phase === 'charging') {
    const x = 440, y = 552, w = 400;
    // sweet-spot band on the power bar: deeper casts reach rarer fish
    meter(ctx, x, y, w, 26, view.power / 100, view.power > 88 ? '#e8542f' : '#ffc94d',
      'CAST POWER', `${Math.round(view.power)}% · ${view.power < 38 ? 'shallow' : view.power < 72 ? 'mid-water' : 'deep!'}`);
    ctx.fillStyle = 'rgba(127,208,140,0.55)';
    ctx.fillRect(x + w * 0.72, y + 3, w * 0.2, 20);
  }
  if (phase === 'reeling' && view.fight) {
    const f = view.fight, cap = view.tensionCap;
    const x = 390, w = 500;
    // tension gauge with green/yellow/red zones scaled to the line's cap
    const y = 496;
    rr(ctx, x, y, w, 26, 13);
    ctx.fillStyle = 'rgba(10,24,36,0.85)'; ctx.fill();
    const zones = [[0, 0.55, '#57b96a'], [0.55, 0.82, '#e8c33d'], [0.82, 1, '#e8542f']];
    for (const [a, b, c] of zones) {
      ctx.fillStyle = c; ctx.globalAlpha = 0.4;
      ctx.fillRect(x + 3 + a * (w - 6), y + 3, (b - a) * (w - 6), 20);
      ctx.globalAlpha = 1;
    }
    const frac = clamp(f.tension / cap, 0, 1);
    ctx.fillStyle = f.tension > cap ? '#ff2e1f' : '#fff';
    const nx = x + 3 + frac * (w - 6);
    ctx.beginPath(); ctx.moveTo(nx, y - 4); ctx.lineTo(nx - 8, y - 18); ctx.lineTo(nx + 8, y - 18); ctx.closePath(); ctx.fill();
    ctx.fillRect(nx - 2, y + 2, 4, 22);
    text(ctx, f.tension > cap ? 'LINE OVERLOADED — EASE OFF!' : 'LINE TENSION', x, y - 30,
      { size: 15, color: f.tension > cap ? '#ff8a7a' : '#ffe9bd', font: 'Verdana, sans-serif' });
    text(ctx, `${Math.round(f.tension)} / ${cap}`, x + w, y - 30,
      { size: 15, align: 'right', color: '#fff', font: 'Verdana, sans-serif' });
    meter(ctx, x, y + 40, w, 18, f.progress, '#5ab0e8', 'REELING IN', `${Math.round(f.progress * 100)}%`);
    meter(ctx, x, y + 76, w, 14, f.stamina, '#c39af0', 'FISH STAMINA', f.stamina < 0.25 ? 'tiring!' : '');
    if (f.slack > 0.25) {
      text(ctx, 'Too much slack — it will shake the hook!', W / 2, 512,
        { size: 17, align: 'center', color: '#ffb37a' });
    }
  }
  if (phase === 'bite') {
    const pulse = 1 + Math.sin(view.t * 18) * 0.12;
    ctx.save();
    ctx.translate(view.bobber.x, view.bobber.y - 74);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e8542f';
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffe1a0'; ctx.lineWidth = 3.5; ctx.stroke();
    text(ctx, '!', 0, 2, { size: 42, align: 'center', color: '#fff' });
    ctx.restore();
  }
  if (view.message && view.messageT > 0) {
    const a = clamp(view.messageT, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, view.message, W / 2, 196, { size: 34, align: 'center', color: '#ffe9bd' });
    ctx.globalAlpha = 1;
  }
}

// ---- panels ---------------------------------------------------------------
function drawLogPanel(ctx, view) {
  panel(ctx, 140, 108, 1000, 520);
  text(ctx, 'Fish Log — the cove collection', 180, 146, { size: 30, color: '#ffe9bd' });
  const found = SPECIES.filter((s) => view.save.log[s.id]).length;
  text(ctx, `${found} of ${SPECIES.length} species · today ${view.save.dayCatches} fish for ${view.save.dayCoins} coins · best day ${view.save.bestDayCoins} coins`,
    180, 178, { size: 16, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
  SPECIES.forEach((s, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 172 + col * 238, y = 202 + row * 132, w = 222, h = 118;
    const entry = view.save.log[s.id];
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = entry ? 'rgba(38,74,100,0.85)' : 'rgba(24,40,56,0.85)';
    ctx.fill();
    ctx.strokeStyle = RARITY_COLORS[s.rarity]; ctx.lineWidth = 2; ctx.stroke();
    drawFish(ctx, x + w / 2, y + 36, 112, s, { silhouette: !entry, alpha: entry ? 1 : 0.55, wiggle: view.t * 3 + i });
    text(ctx, entry ? s.name : '???', x + w / 2, y + 80, { size: 17, align: 'center', color: '#fff' });
    text(ctx, entry ? `${s.rarity} · ×${entry.count} · best ${entry.bestCm} cm` : `${s.rarity} · not yet caught`,
      x + w / 2, y + 102, { size: 13, align: 'center', color: RARITY_COLORS[s.rarity], font: 'Verdana, sans-serif' });
  });
  button(ctx, view, 1060, 128, 56, 40, '✕', 'close');
}

function drawShopPanel(ctx, view) {
  const save = view.save;
  panel(ctx, 190, 108, 900, 520);
  text(ctx, 'Tackle Shop', 230, 146, { size: 30, color: '#ffe9bd' });
  text(ctx, `You have ${save.coins} coins · today: ${save.dayCatches} fish for ${save.dayCoins} coins`,
    230, 178, { size: 16, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
  UPGRADES.forEach((track, i) => {
    const y = 212 + i * 104;
    const owned = save.upgrades[track.id];
    const current = tierOf(save, track.id);
    const next = track.tiers[owned + 1];
    rr(ctx, 230, y, 820, 90, 12);
    ctx.fillStyle = 'rgba(38,74,100,0.8)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,77,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, `${track.name}: ${current.name}`, 256, y + 30, { size: 21, color: '#fff' });
    const effect = track.id === 'line' ? `Tension cap ${current.tensionCap}${next ? ` → ${next.tensionCap}` : ''} before the line snaps`
      : track.id === 'rod' ? `Bite window +${current.biteWindow.toFixed(2)}s${next ? ` → +${next.biteWindow.toFixed(2)}s` : ''}, faster reeling`
      : `Rare-fish odds ×${current.rareMul}${next ? ` → ×${next.rareMul}` : ''}`;
    text(ctx, effect, 256, y + 60, { size: 15, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
    for (let pip = 0; pip < 3; pip++) {
      ctx.fillStyle = pip <= owned ? '#ffc94d' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(700 + pip * 26, y + 30, 8, 0, Math.PI * 2); ctx.fill();
    }
    if (next) {
      button(ctx, view, 856, y + 22, 168, 46, `Buy ${next.name.split(' ')[0]} · ${next.cost}¢`,
        `buy:${track.id}`, { disabled: save.coins < next.cost, size: 15 });
    } else {
      text(ctx, 'MAX', 940, y + 45, { size: 18, align: 'center', color: '#ffc94d' });
    }
  });
  // spot unlock row
  const y = 524;
  rr(ctx, 230, y, 820, 76, 12);
  ctx.fillStyle = 'rgba(38,74,100,0.8)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,77,0.45)'; ctx.stroke();
  text(ctx, save.jettyUnlocked ? 'Deep Jetty — unlocked' : 'Deep Jetty — beyond the lantern posts', 256, y + 28, { size: 20, color: '#fff' });
  text(ctx, SPOTS[1].blurb, 256, y + 54, { size: 14, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
  if (!save.jettyUnlocked) {
    button(ctx, view, 856, y + 16, 168, 46, `Unlock · ${SPOTS[1].unlockCost}¢`, 'unlock:jetty',
      { disabled: save.coins < SPOTS[1].unlockCost, size: 15 });
  } else {
    button(ctx, view, 856, y + 16, 168, 46, save.spot === 'jetty' ? 'Fishing here' : 'Go to jetty', 'spot:jetty', { size: 15 });
  }
  button(ctx, view, 1010, 128, 56, 40, '✕', 'close');
}

function drawHelpPanel(ctx, view) {
  panel(ctx, 290, 96, 700, 540);
  text(ctx, 'How to fish Lantern Cove', 640, 140, { size: 30, align: 'center', color: '#ffe9bd' });
  const lines = [
    ['1 · CAST', 'Hold SPACE / mouse / touch to charge, release to cast.', 'Farther casts reach deeper, rarer fish.'],
    ['2 · WAIT', 'Watch the bobber. Shallow nibbles are false alarms —', 'striking at a nibble scares the fish away.'],
    ['3 · BITE!', 'When the bobber plunges and “!” flashes, press fast', 'to set the hook before the window closes.'],
    ['4 · REEL', 'Hold to reel in — tension climbs. Ease off in the red', 'or the line snaps; too much slack and it escapes.', 'Surges spike tension: let them run, then gain line.'],
  ];
  lines.forEach(([head, a, b, c], i) => {
    const y = 196 + i * 96;
    text(ctx, head, 350, y, { size: 20, color: '#ffc94d' });
    text(ctx, a, 350, y + 28, { size: 16, color: '#f4ead2', font: 'Verdana, sans-serif', weight: 400 });
    text(ctx, b, 350, y + 52, { size: 16, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
    if (c) text(ctx, c, 350, y + 76, { size: 16, color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
  });
  text(ctx, 'L log · B shop · 1/2 spots · M mute · P pause · Esc close',
    640, 600, { size: 15, align: 'center', color: '#8fb3cc', font: 'Verdana, sans-serif', weight: 400 });
  button(ctx, view, 906, 116, 56, 40, '✕', 'close');
}

function drawCatchCard(ctx, view) {
  const c = view.lastCatch;
  if (!c) return;
  const w = 560, h = 330, x = (W - w) / 2, y = 150;
  panel(ctx, x, y, w, h, 'rgba(18,40,58,0.96)');
  text(ctx, c.trophy ? '★ TROPHY CATCH ★' : 'You landed…', W / 2, y + 42,
    { size: 19, align: 'center', color: c.trophy ? '#ffc94d' : '#bcd3ea', font: 'Verdana, sans-serif' });
  drawFish(ctx, W / 2, y + 118, Math.min(330, 120 + c.cm * 1.5), c.species, { wiggle: view.t * 6 });
  text(ctx, c.species.name, W / 2, y + 192, { size: 36, align: 'center', color: '#fff' });
  text(ctx, `${c.species.rarity} · ${c.cm} cm · ${c.kg} kg`, W / 2, y + 228,
    { size: 18, align: 'center', color: RARITY_COLORS[c.species.rarity], font: 'Verdana, sans-serif' });
  text(ctx, `+${c.coins} coins${c.isBest ? ' · new personal best!' : ''}${c.isNew ? ' · new species!' : ''}`,
    W / 2, y + 262, { size: 19, align: 'center', color: '#ffc94d' });
  text(ctx, `Day total: ${view.save.dayCatches} fish · ${view.save.dayCoins} coins — press SPACE to cast again`,
    W / 2, y + 300, { size: 14, align: 'center', color: '#bcd3ea', font: 'Verdana, sans-serif', weight: 400 });
}

function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(8,18,30,0.42)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'LANTERN COVE', W / 2, 190, { size: 84, align: 'center', color: '#ffe9bd' });
  text(ctx, 'a quiet fishing game of nibbles, surges and one legendary fish',
    W / 2, 248, { size: 21, align: 'center', color: '#d8ecf6', font: 'Verdana, sans-serif', weight: 400 });
  panel(ctx, 390, 300, 500, 196, 'rgba(16,34,48,0.88)');
  const rows = [
    'Hold & release — cast for depth',
    'Ignore the nibbles — strike at the plunge',
    'Reel in the green, ease off in the red',
    'Sell the day’s catch, upgrade your tackle',
  ];
  rows.forEach((r, i) => text(ctx, r, W / 2, 342 + i * 38,
    { size: 18, align: 'center', color: '#f4ead2', font: 'Verdana, sans-serif', weight: 400 }));
  const pulse = 0.75 + Math.sin(view.t * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press SPACE or tap to start fishing', W / 2, 560, { size: 26, align: 'center', color: '#ffc94d' });
  ctx.globalAlpha = 1;
}

// ---- frame ----------------------------------------------------------------
export function drawScene(ctx, view) {
  const pal = paletteAt(view.hour);
  view.buttons.length = 0;
  drawSky(ctx, view, pal);
  drawWater(ctx, view, pal);
  // the fighting fish, under the surface on the line
  if (view.fishPos && view.hooked) {
    drawFish(ctx, view.fishPos.x, view.fishPos.y, view.fishPos.len, view.hooked.species,
      { flip: -1, wiggle: view.t * (view.phase === 'reeling' ? 11 : 5), alpha: 0.96 });
  }
  drawDockAndAngler(ctx, view, pal);
  drawRodAndLine(ctx, view);
  drawBobber(ctx, view);
  // lure glint at the line's end while casting
  if (view.phase === 'casting' && view.lineTarget) {
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath(); ctx.arc(view.lineTarget.x, view.lineTarget.y, 5, 0, Math.PI * 2); ctx.fill();
  }
  drawHud(ctx, view);
  drawPromptAndMeters(ctx, view);
  if (view.panel) { ctx.fillStyle = 'rgba(6,14,24,0.45)'; ctx.fillRect(0, 0, W, H); }
  if (view.phase === 'caught') drawCatchCard(ctx, view);
  if (view.panel === 'log') drawLogPanel(ctx, view);
  if (view.panel === 'shop') drawShopPanel(ctx, view);
  if (view.panel === 'help') drawHelpPanel(ctx, view);
  if (view.phase === 'title' && !view.panel) drawTitle(ctx, view);
  if (view.paused) {
    ctx.fillStyle = 'rgba(8,18,30,0.55)'; ctx.fillRect(0, 0, W, H);
    text(ctx, 'Paused — press P to resume', W / 2, H / 2, { size: 36, align: 'center', color: '#ffe9bd' });
  }
}
