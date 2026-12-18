// Emberfall renderer: one 1280x720 canvas, all art procedural.
// Every frame rebuilds `hits` (clickable rectangles with an action name);
// main.js dispatches clicks against it, so what you see is exactly what
// you can click. Cards are drawn from data.js text generation, so printed
// numbers always match engine behaviour.

import { SUITS, CARD_BY_ID, RELIC_BY_ID, NODE_INFO, cardText } from './data.js';
import { fxOf, hitDamage } from './engine.js';

export const W = 1280, H = 720;
export const hits = [];
let mouse = { x: -99, y: -99 };

const INK = '#f7ead0', DIM = '#cbb49a';
const FONT = (px, weight = 600) => `${weight} ${px}px Georgia, 'Times New Roman', serif`;
const SANS = (px, weight = 600) => `${weight} ${px}px 'Segoe UI', system-ui, sans-serif`;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(24,14,20,0.88)', stroke = 'rgba(232,194,104,0.55)') {
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, px = 18, color = INK, align = 'center', weight = 600, font = SANS) {
  ctx.font = font(px, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, px, color, lineH = px * 1.28, weight = 500) {
  ctx.font = SANS(px, weight);
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxW && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, px, color, 'center', weight));
  return lines.length * lineH;
}
const hovered = (x, y, w, h) => mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;

function button(ctx, x, y, w, h, label, action, data = null, opts = {}) {
  const hot = hovered(x, y, w, h) && !opts.disabled;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (opts.disabled) { grad.addColorStop(0, '#3a3238'); grad.addColorStop(1, '#2a242a'); }
  else if (hot) { grad.addColorStop(0, '#a8542a'); grad.addColorStop(1, '#7a3418'); }
  else { grad.addColorStop(0, '#6e3a20'); grad.addColorStop(1, '#4c2412'); }
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = hot ? '#ffd9b0' : 'rgba(232,194,104,0.8)';
  ctx.lineWidth = hot ? 2.5 : 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.px || 20, opts.disabled ? '#8a7f7a' : '#ffe9c4', 'center', 700, FONT);
  if (!opts.disabled) hits.push({ x, y, w, h, action, data });
  return hot;
}

// ---------- suit glyphs: shape + colour, never colour alone ----------
export function suitIcon(ctx, shape, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color; ctx.strokeStyle = color;
  const s = size;
  ctx.beginPath();
  if (shape === 'flame') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.75, -s * 0.25, s * 0.8, s * 0.35, s * 0.45, s * 0.75);
    ctx.bezierCurveTo(s * 0.2, s * 1.02, -s * 0.2, s * 1.02, -s * 0.45, s * 0.75);
    ctx.bezierCurveTo(-s * 0.8, s * 0.35, -s * 0.55, -s * 0.15, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,233,196,0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.25);
    ctx.bezierCurveTo(s * 0.4, s * 0.15, s * 0.35, s * 0.6, 0, s * 0.78);
    ctx.bezierCurveTo(-s * 0.35, s * 0.6, -s * 0.4, s * 0.15, 0, -s * 0.25);
    ctx.fill();
  } else if (shape === 'wave') {
    ctx.lineWidth = s * 0.34; ctx.lineCap = 'round';
    for (const dy of [-s * 0.45, s * 0.25]) {
      ctx.beginPath();
      ctx.moveTo(-s, dy);
      ctx.bezierCurveTo(-s * 0.5, dy - s * 0.55, -s * 0.1, dy + s * 0.55, s * 0.35, dy);
      ctx.bezierCurveTo(s * 0.65, dy - s * 0.4, s * 0.85, dy - s * 0.2, s, dy);
      ctx.stroke();
    }
  } else if (shape === 'leaf') {
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.9, -s * 0.5, s * 0.85, s * 0.55, 0, s);
    ctx.bezierCurveTo(-s * 0.85, s * 0.55, -s * 0.9, -s * 0.5, 0, -s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,40,14,0.65)'; ctx.lineWidth = s * 0.14;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.85); ctx.lineTo(0, s * 0.9); ctx.stroke();
  } else if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.45 : s;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  } else { // crown
    ctx.moveTo(-s, s * 0.7); ctx.lineTo(-s, -s * 0.35); ctx.lineTo(-s * 0.45, s * 0.12);
    ctx.lineTo(0, -s * 0.85); ctx.lineTo(s * 0.45, s * 0.12); ctx.lineTo(s, -s * 0.35);
    ctx.lineTo(s, s * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillRect(-s, s * 0.78, s * 2, s * 0.2);
  }
  ctx.restore();
}

// ---------- backdrop: the Ashen Court hall ----------
const embers = Array.from({ length: 90 }, (_, i) => ({
  x: (i * 173) % W, y: (i * 271) % H, r: 0.8 + (i % 5) * 0.55,
  speed: 9 + (i % 7) * 3.4, sway: (i % 11) * 0.7,
}));
const backdropCache = new Map();
function backdrop(ctx, s, warm = 1) {
  // The hall is static; only embers move. Cache the painted hall once per
  // warmth level so software-rendered browsers keep a smooth frame rate.
  const key = Math.round(warm * 20);
  let cached = backdropCache.get(key);
  if (!cached) {
    cached = document.createElement('canvas');
    cached.width = W; cached.height = H;
    drawBackdropStatic(cached.getContext('2d'), warm);
    backdropCache.set(key, cached);
  }
  ctx.drawImage(cached, 0, 0);
  for (const e of embers) {
    const y = H - ((e.y + s.time * e.speed) % (H + 40));
    const x = e.x + Math.sin(s.time * 0.7 + e.sway) * 16;
    ctx.fillStyle = `rgba(255,${150 + Math.floor(60 * Math.sin(e.sway + s.time * 2))},70,0.75)`;
    ctx.beginPath(); ctx.arc(x, y, e.r, 0, Math.PI * 2); ctx.fill();
  }
}
function drawBackdropStatic(ctx, warm = 1) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1d0f1c');
  sky.addColorStop(0.45, '#33161f');
  sky.addColorStop(0.78, '#4a2018');
  sky.addColorStop(1, '#241016');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // great arched window with a burning sky
  const win = ctx.createRadialGradient(640, 300, 60, 640, 300, 430);
  win.addColorStop(0, `rgba(255,150,70,${0.5 * warm})`);
  win.addColorStop(0.55, `rgba(190,70,40,${0.28 * warm})`);
  win.addColorStop(1, 'rgba(60,20,30,0)');
  ctx.fillStyle = win; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(430, 560); ctx.lineTo(430, 250);
  ctx.quadraticCurveTo(430, 70, 640, 55);
  ctx.quadraticCurveTo(850, 70, 850, 250);
  ctx.lineTo(850, 560); ctx.closePath();
  ctx.clip();
  const fire = ctx.createLinearGradient(0, 60, 0, 560);
  fire.addColorStop(0, '#5c2440'); fire.addColorStop(0.5, '#a03c26'); fire.addColorStop(1, '#e07a34');
  ctx.fillStyle = fire; ctx.fillRect(420, 40, 440, 530);
  ctx.fillStyle = 'rgba(255,214,150,0.85)';
  ctx.beginPath(); ctx.arc(640, 330, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(70,26,34,0.9)';
  for (let i = 0; i < 7; i++) { // distant spires
    const x = 445 + i * 62, hgt = 120 + ((i * 53) % 130);
    ctx.beginPath();
    ctx.moveTo(x, 560); ctx.lineTo(x + 16, 560 - hgt); ctx.lineTo(x + 32, 560);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(232,194,104,0.5)'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(430, 560); ctx.lineTo(430, 250);
  ctx.quadraticCurveTo(430, 70, 640, 55);
  ctx.quadraticCurveTo(850, 70, 850, 250);
  ctx.lineTo(850, 560); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(640, 58); ctx.lineTo(640, 560); ctx.stroke();
  // pillars
  for (const px of [70, 190, 1010, 1130]) {
    const g = ctx.createLinearGradient(px, 0, px + 64, 0);
    g.addColorStop(0, '#1c1016'); g.addColorStop(0.5, '#3d2430'); g.addColorStop(1, '#160c12');
    ctx.fillStyle = g; ctx.fillRect(px, 0, 64, 600);
    ctx.fillStyle = '#2c1a24';
    ctx.fillRect(px - 8, 84, 80, 26); ctx.fillRect(px - 8, 520, 80, 26);
    ctx.fillStyle = 'rgba(255,140,70,0.16)';
    ctx.fillRect(px + 26, 110, 10, 410);
  }
  // floor
  const floor = ctx.createLinearGradient(0, 560, 0, H);
  floor.addColorStop(0, '#3a1c20'); floor.addColorStop(1, '#170b10');
  ctx.fillStyle = floor; ctx.fillRect(0, 560, W, H - 560);
  ctx.strokeStyle = 'rgba(255,170,100,0.14)'; ctx.lineWidth = 2;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath(); ctx.moveTo(640 + i * 46, 560); ctx.lineTo(640 + i * 150, H); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(640, 618, 470, 58, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(232,194,104,0.3)'; ctx.stroke();
  const vig = ctx.createRadialGradient(640, 360, 380, 640, 360, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

// ---------- portraits: procedural duelists ----------
function portrait(ctx, foe, x, y, r, s) {
  const hue = foe.hue;
  const bob = Math.sin(s.time * 1.6 + hue) * 4;
  y += bob;
  ctx.save();
  // halo ring + backdrop disc
  const disc = ctx.createRadialGradient(x, y - r * 0.2, r * 0.2, x, y, r * 1.25);
  disc.addColorStop(0, `hsl(${hue} 55% 34%)`);
  disc.addColorStop(1, `hsl(${hue} 60% 13%)`);
  ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
  ctx.fillStyle = disc; ctx.fill();
  ctx.strokeStyle = foe.elite || foe.boss ? '#ffd166' : 'rgba(232,194,104,0.65)';
  ctx.lineWidth = foe.boss ? 5 : 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 1.12, 0, Math.PI * 2); ctx.clip();
  const body = `hsl(${hue} 45% 26%)`, cloth = `hsl(${hue} 58% 40%)`;
  const skin = foe.kind === 'golem' ? '#8a6a58' : foe.kind === 'imp' ? '#c96a4a' : '#e8c39a';
  // shoulders / robe
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.95, y + r * 1.15);
  ctx.quadraticCurveTo(x - r * 0.8, y + r * 0.32, x - r * 0.34, y + r * 0.24);
  ctx.lineTo(x + r * 0.34, y + r * 0.24);
  ctx.quadraticCurveTo(x + r * 0.8, y + r * 0.32, x + r * 0.95, y + r * 1.15);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.34, y + r * 0.24); ctx.lineTo(x, y + r * 0.85); ctx.lineTo(x + r * 0.34, y + r * 0.24);
  ctx.lineTo(x + r * 0.2, y + r * 0.2); ctx.lineTo(x, y + r * 0.6); ctx.lineTo(x - r * 0.2, y + r * 0.2);
  ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(x, y - r * 0.18, r * 0.34, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  // kind-specific features
  ctx.fillStyle = `hsl(${hue} 60% 22%)`;
  if (foe.kind === 'imp' || foe.kind === 'sovereign') { // horns
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + dir * r * 0.26, y - r * 0.48);
      ctx.quadraticCurveTo(x + dir * r * 0.72, y - r * 0.95, x + dir * r * 0.86, y - r * 0.55);
      ctx.quadraticCurveTo(x + dir * r * 0.55, y - r * 0.42, x + dir * r * 0.3, y - r * 0.3);
      ctx.closePath(); ctx.fill();
    }
  }
  if (foe.kind === 'sovereign' || foe.kind === 'warden') {
    suitIcon(ctx, 'crown', x, y - r * 0.68, r * 0.34, '#ffd166');
  }
  if (foe.kind === 'witch' || foe.kind === 'oracle') { // tall hat / hood
    ctx.beginPath();
    ctx.moveTo(x - r * 0.52, y - r * 0.42);
    ctx.quadraticCurveTo(x - r * 0.1, y - r * 1.25, x + r * 0.34, y - r * 1.02);
    ctx.quadraticCurveTo(x + r * 0.3, y - r * 0.6, x + r * 0.52, y - r * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x - r * 0.62, y - r * 0.48, r * 1.24, r * 0.1);
    suitIcon(ctx, 'star', x + r * 0.08, y - r * 0.78, r * 0.14, '#ecdfff');
  }
  if (foe.kind === 'moth') { // wings + antennae
    ctx.fillStyle = 'rgba(240,220,170,0.55)';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + dir * r * 0.78, y - r * 0.1, r * 0.42, r * 0.72, dir * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8c39a'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + dir * r * 0.14, y - r * 0.55);
      ctx.quadraticCurveTo(x + dir * r * 0.5, y - r * 1.0, x + dir * r * 0.66, y - r * 0.9);
      ctx.stroke();
    }
  }
  if (foe.kind === 'golem') { // kiln mouth glow + cracks
    ctx.fillStyle = '#ffb37a';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.08, r * 0.16, r * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,80,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.3, y - r * 0.5); ctx.lineTo(x - r * 0.12, y - r * 0.2); ctx.lineTo(x - r * 0.26, y + r * 0.05);
    ctx.moveTo(x + r * 0.28, y - r * 0.44); ctx.lineTo(x + r * 0.14, y - r * 0.14);
    ctx.stroke();
  }
  if (foe.kind === 'hero' || foe.kind === 'duelist' || foe.kind === 'squire') { // hair sweep
    ctx.beginPath();
    ctx.ellipse(x, y - r * 0.44, r * 0.36, r * 0.24, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - r * 0.36, y - r * 0.46, r * 0.12, r * 0.5);
    ctx.fillRect(x + r * 0.24, y - r * 0.46, r * 0.12, r * 0.5);
  }
  if (foe.kind === 'hero') { // ember circlet
    ctx.strokeStyle = '#e8c268'; ctx.lineWidth = Math.max(2.5, r * 0.045);
    ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 0.33, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    suitIcon(ctx, 'flame', x, y - r * 0.62, r * 0.13, '#ff9a5c');
  }
  if (foe.kind === 'duelist') { // leaf mask stripe
    suitIcon(ctx, 'leaf', x + r * 0.3, y - r * 0.52, r * 0.2, '#7ec850');
  }
  if (foe.kind === 'squire') { // helm band
    ctx.fillRect(x - r * 0.36, y - r * 0.56, r * 0.72, r * 0.16);
    ctx.fillStyle = '#e8c268'; ctx.fillRect(x - r * 0.05, y - r * 0.56, r * 0.1, r * 0.34);
  }
  // eyes
  const eyeY = y - r * 0.2, eyeDx = r * 0.14;
  for (const dir of [-1, 1]) {
    ctx.fillStyle = foe.kind === 'golem' || foe.kind === 'sovereign' ? '#ffd166' : '#241118';
    ctx.beginPath(); ctx.ellipse(x + dir * eyeDx, eyeY, r * 0.045, r * 0.065, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(36,17,24,0.8)'; ctx.lineWidth = Math.max(2, r * 0.03); ctx.lineCap = 'round';
  ctx.beginPath(); // determined mouth
  ctx.moveTo(x - r * 0.11, y + r * 0.1); ctx.lineTo(x + r * 0.11, y + r * 0.1); ctx.stroke();
  ctx.restore();
}

function heroPortrait(ctx, x, y, r, s) {
  portrait(ctx, { hue: 32, kind: 'hero', elite: false, boss: false }, x, y, r, s);
  suitIcon(ctx, 'flame', x, y + r * 0.62, r * 0.22, '#ff9a5c');
}

// ---------- cards ----------
const RARITY_COLOR = { starter: '#b8a88f', common: '#d8d2c4', uncommon: '#7ec8e8', rare: '#ffd166' };
export function drawCard(ctx, c, x, y, w, h, opts = {}) {
  const card = CARD_BY_ID[c.id];
  const suit = SUITS[card.suit];
  const lift = opts.lift || 0;
  y -= lift;
  ctx.save();
  if (opts.angle) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.angle); ctx.translate(-w / 2, -h / 2); x = 0; y = 0; }
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.glow ? 26 : 12;
  ctx.shadowOffsetY = 6;
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#fdf3dc'); body.addColorStop(0.55, '#f3e2c2'); body.addColorStop(1, '#e3cda3');
  rr(ctx, x, y, w, h, 13);
  ctx.fillStyle = opts.dim ? '#9a8d78' : body; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = opts.glow ? '#ffd166' : suit.deep;
  ctx.lineWidth = opts.glow ? 3.5 : 2.5; ctx.stroke();
  // suit banner
  ctx.save();
  rr(ctx, x + 3, y + 3, w - 6, h - 6, 10); ctx.clip();
  const banner = ctx.createLinearGradient(x, y, x + w, y + h * 0.42);
  banner.addColorStop(0, suit.color); banner.addColorStop(1, suit.deep);
  ctx.fillStyle = banner;
  ctx.fillRect(x, y, w, h * 0.4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.ellipse(x + w * 0.78, y + h * 0.1, w * 0.42, h * 0.16, -0.4, 0, Math.PI * 2); ctx.fill();
  suitIcon(ctx, suit.shape, x + w / 2, y + h * 0.21, h * 0.105, 'rgba(255,248,230,0.95)');
  ctx.restore();
  // cost orb
  ctx.beginPath(); ctx.arc(x + 19, y + 19, 16, 0, Math.PI * 2);
  const orb = ctx.createRadialGradient(x + 13, y + 12, 3, x + 19, y + 19, 17);
  orb.addColorStop(0, '#ffe9b0'); orb.addColorStop(1, '#c47b24');
  ctx.fillStyle = orb; ctx.fill();
  ctx.strokeStyle = '#6e4410'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(card.cost), x + 19, y + 20, 19, '#3a2408', 'center', 800);
  // rarity gem
  ctx.save();
  ctx.translate(x + w - 18, y + 19); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = RARITY_COLOR[card.rarity];
  ctx.fillRect(-7, -7, 14, 14);
  ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = 1.5; ctx.strokeRect(-7, -7, 14, 14);
  ctx.restore();
  // name + type ribbon
  text(ctx, card.name + (c.forged ? ' +' : ''), x + w / 2, y + h * 0.465, Math.min(19, w * 0.128), '#33241a', 'center', 700, FONT);
  const ribbonW = Math.min(w - 26, 86);
  rr(ctx, x + (w - ribbonW) / 2, y + h * 0.505, ribbonW, 19, 9);
  ctx.fillStyle = suit.deep; ctx.fill();
  text(ctx, `${suit.name} ${card.type}`, x + w / 2, y + h * 0.505 + 10, 11.5, suit.pale, 'center', 700);
  // rules text (generated, always truthful)
  wrap(ctx, cardText(card, c.forged), x + w / 2, y + h * 0.6, w - 22, Math.min(14.5, w * 0.098), '#453222', Math.min(18, h * 0.085), 600);
  if (opts.flavor !== false && h >= 190) {
    ctx.font = `italic 500 11px Georgia, serif`;
    ctx.fillStyle = 'rgba(90,66,44,0.85)';
    ctx.textAlign = 'center';
    const fl = card.flavor.length > 42 ? card.flavor.slice(0, 41) + '…' : card.flavor;
    ctx.fillText(fl, x + w / 2, y + h - 14);
  }
  if (opts.keyHint) {
    ctx.beginPath(); ctx.arc(x + w - 16, y + h - 16, 11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(36,20,26,0.85)'; ctx.fill();
    text(ctx, opts.keyHint, x + w - 16, y + h - 15, 12, '#ffe9c4', 'center', 700);
  }
  ctx.restore();
  return { x, y: y + lift, w, h };
}
function cardBack(ctx, x, y, w, h, angle = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angle);
  rr(ctx, -w / 2, -h / 2, w, h, 8);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#5c2440'); g.addColorStop(1, '#33161f');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(232,194,104,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  rr(ctx, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 6);
  ctx.strokeStyle = 'rgba(232,194,104,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
  suitIcon(ctx, 'flame', 0, 0, Math.min(w, h) * 0.24, '#ff9a5c');
  ctx.restore();
}

// ---------- shared chrome ----------
function hpBar(ctx, x, y, w, hp, maxHp, label) {
  rr(ctx, x, y, w, 20, 10);
  ctx.fillStyle = 'rgba(20,10,14,0.85)'; ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, frac < 0.3 ? '#c0392b' : '#d3543a');
    g.addColorStop(1, frac < 0.3 ? '#e74c3c' : '#ff8a5c');
    rr(ctx, x + 2, y + 2, (w - 4) * frac, 16, 8);
    ctx.fillStyle = g; ctx.fill();
  }
  ctx.strokeStyle = 'rgba(232,194,104,0.6)'; ctx.lineWidth = 1.2;
  rr(ctx, x, y, w, 20, 10); ctx.stroke();
  text(ctx, label, x + w / 2, y + 11, 14, '#fff3e0', 'center', 800);
}
function statusPills(ctx, items, x, y, align = 'center') {
  // items: [label, color]
  ctx.font = SANS(13, 700);
  const widths = items.map(([label]) => ctx.measureText(label).width + 20);
  const total = widths.reduce((a, b) => a + b + 6, -6);
  let cx = align === 'center' ? x - total / 2 : x;
  items.forEach(([label, color], i) => {
    rr(ctx, cx, y, widths[i], 24, 12);
    ctx.fillStyle = 'rgba(22,12,18,0.88)'; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, label, cx + widths[i] / 2, y + 13, 13, color, 'center', 700);
    cx += widths[i] + 6;
  });
}
function topBar(ctx, s) {
  ctx.fillStyle = 'rgba(18,9,14,0.82)';
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = 'rgba(232,194,104,0.45)';
  ctx.fillRect(0, 52, W, 2);
  suitIcon(ctx, 'flame', 34, 26, 15, '#ff9a5c');
  text(ctx, 'EMBERFALL', 58, 27, 19, '#ffe9c4', 'left', 700, FONT);
  text(ctx, s.tier >= 8 ? 'The Throne' : `Court ${Math.min(8, s.tier + 1)} of 8`, 238, 27, 15, DIM, 'left', 600);
  // progress pips
  for (let i = 0; i < 9; i++) {
    const x = 400 + i * 30;
    ctx.beginPath(); ctx.arc(x, 26, i === 8 ? 9 : 7, 0, Math.PI * 2);
    ctx.fillStyle = i < s.tier ? '#ff9a5c' : i === s.tier ? '#ffd166' : 'rgba(203,180,154,0.35)';
    ctx.fill();
    if (i === 8) suitIcon(ctx, 'crown', x, 25, 7, '#3a2408');
  }
  text(ctx, `♥ ${Math.max(0, s.hp)}/${s.maxHp}`, 800, 27, 17, s.hp <= s.maxHp * 0.3 ? '#ff8a8a' : '#ffb37a', 'center', 800);
  text(ctx, `● ${s.gold} gold`, 920, 27, 17, '#ffd166', 'center', 800);
  text(ctx, `Deck ${s.deck.length} (D)`, 1040, 27, 15, DIM, 'center', 600);
  text(ctx, s.muted ? 'Muted (M)' : 'Sound (M)', 1165, 27, 15, DIM, 'center', 600);
  hits.push({ x: 975, y: 4, w: 130, h: 44, action: 'deck' });
  hits.push({ x: 1105, y: 4, w: 120, h: 44, action: 'mute' });
  // relic shelf
  s.relics.forEach((id, i) => {
    const x = 58 + i * 40, y = 78;
    const hot = hovered(x - 17, y - 17, 34, 34);
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(24,14,20,0.9)'; ctx.fill();
    ctx.strokeStyle = hot ? '#ffd166' : 'rgba(232,194,104,0.7)';
    ctx.lineWidth = hot ? 2.5 : 1.5; ctx.stroke();
    const icon = RELIC_BY_ID[id].icon;
    if (icon === 'shield') {
      ctx.fillStyle = '#9fd8ff';
      ctx.beginPath();
      ctx.moveTo(x, y - 11); ctx.lineTo(x + 9, y - 7); ctx.lineTo(x + 9, y + 2);
      ctx.quadraticCurveTo(x + 9, y + 10, x, y + 13);
      ctx.quadraticCurveTo(x - 9, y + 10, x - 9, y + 2);
      ctx.lineTo(x - 9, y - 7); ctx.closePath(); ctx.fill();
    } else if (icon === 'coin') {
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166'; ctx.fill();
      text(ctx, 'G', x, y + 1, 13, '#6e4410', 'center', 800);
    } else if (icon === 'swords') {
      text(ctx, '⚔', x, y + 1, 18, '#ffe9c4', 'center', 700);
    } else {
      suitIcon(ctx, icon, x, y, 11, '#ffd9b0');
    }
    if (hot) {
      const r = RELIC_BY_ID[id];
      panel(ctx, x - 8, y + 24, 250, 64);
      text(ctx, r.name, x + 14, y + 42, 15, '#ffd166', 'left', 700, FONT);
      ctx.font = SANS(13, 500);
      wrap(ctx, r.text, x + 117, y + 62, 232, 13, INK, 16, 500);
    }
  });
}
function messagePill(ctx, s, y = 462) {
  if (!s.message || s.messageT <= 0) return;
  ctx.font = SANS(16, 600);
  const w = Math.min(980, ctx.measureText(s.message).width + 44);
  panel(ctx, 640 - w / 2, y - 19, w, 38, 'rgba(22,12,18,0.9)');
  text(ctx, s.message, 640, y + 1, 16, '#ffe9c4', 'center', 600);
}
function fxLayer(ctx, s) {
  for (const f of s.fx) {
    const t = f.t / f.life;
    if (f.kind === 'burst') {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + f.x * 0.01;
        const dist = 14 + t * 62;
        ctx.fillStyle = `rgba(255,${140 + (i % 4) * 24},70,${1 - t})`;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * dist, f.y + Math.sin(a) * dist * 0.7 - t * 22, 3.4 * (1 - t) + 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (f.text) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.2);
      ctx.font = SANS(21, 800);
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(24,10,14,0.85)';
      const y = f.y - t * 52;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
      ctx.restore();
    }
  }
}

// ---------- screens ----------
function titleScreen(ctx, s) {
  backdrop(ctx, s, 1.15);
  // hero hand of fanned cards under the title
  const fan = ['cinder_lash', 'tidal_wave', 'thorn_coat', 'starfall', 'briar_wall'];
  fan.forEach((id, i) => {
    const a = (i - 2) * 0.13;
    drawCard(ctx, { id, forged: i === 3 }, 640 - 82 + (i - 2) * 128, 392 + Math.abs(i - 2) * 16, 164, 230, { angle: a, flavor: false });
  });
  ctx.save();
  ctx.shadowColor = 'rgba(255,110,40,0.65)'; ctx.shadowBlur = 34;
  text(ctx, 'EMBERFALL', 640, 168, 104, '#ffe9c4', 'center', 700, FONT);
  ctx.restore();
  text(ctx, '— THE ASHEN COURT —', 640, 232, 27, '#ffb37a', 'center', 600, FONT);
  panel(ctx, 330, 254, 620, 78, 'rgba(22,12,18,0.78)');
  wrap(ctx, 'A roguelike deckbuilding duel. Every foe telegraphs its next move — ' +
    'read the intent card, spend your Energy wisely, dethrone the Ember Sovereign.',
    640, 272, 580, 16.5, INK, 22, 500);
  button(ctx, 510, 648, 260, 56, 'Begin the Climb', 'begin', null, { px: 22 });
  button(ctx, 1060, 648, 150, 48, 'How to Play', 'help', null, { px: 17 });
  text(ctx, 'Mouse or 1–9 play cards · E end turn · D deck · H help · M mute', 36, 692, 14.5, DIM, 'left', 500);
}
function mapScreen(ctx, s) {
  backdrop(ctx, s);
  topBar(ctx, s);
  text(ctx, s.tier >= 8 ? 'The Throne Room' : `Crossroads of Court ${s.tier + 1}`, 640, 122, 40, '#ffe9c4', 'center', 700, FONT);
  text(ctx, s.tier >= 8
    ? 'Beyond this door, the Ember Sovereign. Forge your courage.'
    : 'Three roads. One deck. Choose what your hand needs most.', 640, 158, 17, DIM, 'center', 500);
  const nodes = s.nodes;
  nodes.forEach((node, i) => {
    const info = NODE_INFO[node.type];
    const w = nodes.length === 1 ? 380 : 330, h = 300;
    const x = 640 - (nodes.length * w + (nodes.length - 1) * 40) / 2 + i * (w + 40);
    const y = 205;
    const hot = hovered(x, y, w, h);
    panel(ctx, x, y - (hot ? 8 : 0), w, h, hot ? 'rgba(52,26,30,0.94)' : 'rgba(24,14,20,0.9)',
      hot ? '#ffd166' : 'rgba(232,194,104,0.55)');
    const iconY = y + 92 - (hot ? 8 : 0);
    ctx.beginPath(); ctx.arc(x + w / 2, iconY, 52, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(x + w / 2, iconY - 14, 8, x + w / 2, iconY, 54);
    g.addColorStop(0, node.type === 'boss' || node.type === 'elite' ? '#a03c26' : '#5c3a2a');
    g.addColorStop(1, '#241016');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(232,194,104,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    if (info.icon === 'coin') {
      ctx.beginPath(); ctx.arc(x + w / 2, iconY, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166'; ctx.fill();
      text(ctx, 'G', x + w / 2, iconY + 2, 32, '#6e4410', 'center', 800);
    } else if (info.icon === 'swords') {
      text(ctx, '⚔', x + w / 2, iconY + 2, 52, '#ffe9c4', 'center', 700);
    } else {
      suitIcon(ctx, info.icon, x + w / 2, iconY, 30, node.type === 'rest' ? '#ff9a5c' : '#ffd166');
    }
    text(ctx, info.name, x + w / 2, y + 182 - (hot ? 8 : 0), 27, '#ffe9c4', 'center', 700, FONT);
    wrap(ctx, info.blurb, x + w / 2, y + 218 - (hot ? 8 : 0), w - 52, 16, DIM, 22, 500);
    text(ctx, `Press ${i + 1}`, x + w / 2, y + h - 26 - (hot ? 8 : 0), 14, 'rgba(203,180,154,0.8)', 'center', 600);
    hits.push({ x, y: y - 8, w, h: h + 8, action: 'node', data: i });
  });
  messagePill(ctx, s, 572);
  text(ctx, `Deck: ${s.deck.length} cards · Relics: ${s.relics.length} · Victories: ${s.stats.wins}`, 640, 640, 16, DIM, 'center', 500);
  text(ctx, 'Tip: elites drop relics, merchants thin your deck, rests forge your best card.', 640, 672, 14.5, 'rgba(203,180,154,0.75)', 'center', 500);
}

function intentCard(ctx, s, x, y) {
  const d = s.duel, foe = d.foe, move = foe.intent;
  const w = 196, h = 158;
  panel(ctx, x, y, w, h, 'rgba(40,16,24,0.95)', '#ff9a5c');
  text(ctx, 'INTENT — NEXT MOVE', x + w / 2, y + 20, 12.5, '#ffb37a', 'center', 800);
  text(ctx, move.name, x + w / 2, y + 46, 19, '#ffe9c4', 'center', 700, FONT);
  let line = '', sub = '';
  if (move.kind === 'attack') {
    const per = hitDamage(move.dmg, foe, d);
    line = `⚔ ${per}${move.hits > 1 ? ` × ${move.hits}` : ''} damage`;
    sub = move.hits > 1 ? `${per * move.hits} total if unblocked` : 'Block it or race it';
    if (foe.weak > 0) sub += ' · Weak already counted';
    if (d.vuln > 0) sub += ' · you are Vulnerable';
  } else if (move.kind === 'guard') { line = `🛡 Gains ${move.block} Block`; sub = 'Burn and multi-hits slip past'; }
  else if (move.kind === 'buff') { line = `▲ Gains ${move.str} Strength`; sub = 'Every later hit grows'; }
  else if (move.kind === 'hex') {
    line = move.weak ? `▼ You gain ${move.weak} Weak` : `▼ You gain ${move.vuln} Vulnerable`;
    sub = move.weak ? 'Your attacks deal 25% less' : 'You take 50% more damage';
  } else if (move.kind === 'burn') { line = `♨ You gain ${move.burn} Burn`; sub = 'Ticks at your turn start'; }
  text(ctx, line, x + w / 2, y + 80, 19, '#ffd166', 'center', 800);
  wrap(ctx, sub, x + w / 2, y + 108, w - 24, 13.5, DIM, 18, 500);
  text(ctx, 'Shown face-up: plan around it', x + w / 2, y + h - 16, 12, 'rgba(203,180,154,0.8)', 'center', 600);
}

function duelScreen(ctx, s) {
  backdrop(ctx, s);
  topBar(ctx, s);
  const d = s.duel, foe = d.foe;
  // foe hand, face-down (top centre): they hold cards too
  for (let i = 0; i < d.foeHand; i++) {
    cardBack(ctx, 472 + i * 42, 66 + Math.abs(i - 2) * 5, 54, 76, (i - 2) * 0.07);
  }
  text(ctx, `${foe.name}'s hand`, 590, 158, 13, 'rgba(203,180,154,0.85)', 'center', 600);
  // foe portrait + bars (right of centre)
  portrait(ctx, foe, 905, 252, 86, s);
  text(ctx, foe.name + (foe.elite ? ' ★ ELITE' : foe.boss ? ' ♛ BOSS' : ''), 905, 122, 25, '#ffe9c4', 'center', 700, FONT);
  text(ctx, foe.title, 905, 148, 15, DIM, 'center', 500);
  hpBar(ctx, 790, 356, 230, Math.max(0, foe.hp), foe.maxHp, `${Math.max(0, foe.hp)} / ${foe.maxHp} HP`);
  const foeStatus = [];
  if (foe.block > 0) foeStatus.push([`🛡 Block ${foe.block}`, '#9fd8ff']);
  if (foe.burn > 0) foeStatus.push([`♨ Burn ${foe.burn}`, '#ff9a5c']);
  if (foe.weak > 0) foeStatus.push([`▼ Weak ${foe.weak}`, '#c4ecfa']);
  if (foe.vuln > 0) foeStatus.push([`◎ Vulnerable ${foe.vuln}`, '#ecdfff']);
  if (foe.str > 0) foeStatus.push([`▲ Strength ${foe.str}`, '#ffd9b0']);
  if (foeStatus.length) statusPills(ctx, foeStatus, 905, 386);
  intentCard(ctx, s, 1052, 108);
  // hero (left)
  heroPortrait(ctx, 300, 292, 78, s);
  text(ctx, 'You — the Challenger', 300, 176, 23, '#ffe9c4', 'center', 700, FONT);
  hpBar(ctx, 190, 392, 220, Math.max(0, s.hp), s.maxHp, `${Math.max(0, s.hp)} / ${s.maxHp} HP`);
  const myStatus = [];
  if (d.block > 0) myStatus.push([`🛡 Block ${d.block}`, '#9fd8ff']);
  if (d.str > 0) myStatus.push([`▲ Strength ${d.str}`, '#ffd9b0']);
  if (d.thorns > 0) myStatus.push([`✿ Thorns ${d.thorns}`, '#a8e063']);
  if (d.plated > 0) myStatus.push([`⬢ Plated ${d.plated}`, '#d8d2c4']);
  if (d.regen > 0) myStatus.push([`✚ Regen ${d.regen}`, '#9fe8a8']);
  if (d.burn > 0) myStatus.push([`♨ Burn ${d.burn}`, '#ff9a5c']);
  if (d.weak > 0) myStatus.push([`▼ Weak ${d.weak}`, '#c4ecfa']);
  if (d.vuln > 0) myStatus.push([`◎ Vulnerable ${d.vuln}`, '#ecdfff']);
  if (myStatus.length) statusPills(ctx, myStatus, 300, 422);
  // turn banner + log
  text(ctx, `Turn ${d.turn} — ${d.phase === 'player' ? 'your move' : 'foe acts…'}`, 640, 196, 17, '#ffd166', 'center', 700, FONT);
  d.log.slice(0, 3).forEach((line, i) => {
    text(ctx, line, 640, 222 + i * 20, 13.5, `rgba(203,180,154,${0.85 - i * 0.25})`, 'center', 500);
  });
  messagePill(ctx, s, 470);
  // piles + energy + end turn
  cardBack(ctx, 56, 540, 64, 90, -0.06);
  text(ctx, `Draw ${d.drawPile.length}`, 88, 648, 14, DIM, 'center', 700);
  cardBack(ctx, 132, 540, 64, 90, 0.06);
  text(ctx, `Discard ${d.discard.length}`, 164, 648, 14, DIM, 'center', 700);
  if (d.exhausted.length) text(ctx, `Exhausted ${d.exhausted.length}`, 126, 674, 13, 'rgba(203,180,154,0.8)', 'center', 600);
  for (let i = 0; i < Math.max(d.maxEnergy, d.energy); i++) {
    const x = 88 + i * 42, y = 492;
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2);
    const g = ctx.createRadialGradient(x - 5, y - 6, 3, x, y, 18);
    if (i < d.energy) { g.addColorStop(0, '#ffe9b0'); g.addColorStop(1, '#e07a24'); }
    else { g.addColorStop(0, '#4a3a34'); g.addColorStop(1, '#2c201c'); }
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = i < d.energy ? '#ffd166' : 'rgba(203,180,154,0.4)';
    ctx.lineWidth = 2; ctx.stroke();
    suitIcon(ctx, 'flame', x, y, 9, i < d.energy ? '#fff3e0' : 'rgba(203,180,154,0.5)');
  }
  text(ctx, `Energy ${d.energy}/${d.maxEnergy}`, 110, 462, 14, '#ffd9b0', 'center', 700);
  button(ctx, 1064, 560, 176, 62, 'End Turn (E)', 'endTurn', null, { px: 20, disabled: d.phase !== 'player' });
  // hand fan
  const n = d.hand.length;
  const cw = 158, ch = 222;
  const spread = Math.min(132, n > 1 ? 820 / n : 132);
  d.hand.forEach((c, i) => {
    const cx = 640 + (i - (n - 1) / 2) * spread;
    const x = cx - cw / 2;
    const y = 492 + Math.abs(i - (n - 1) / 2) * 7;
    const card = CARD_BY_ID[c.id];
    const playable = d.phase === 'player' && card.cost <= d.energy;
    const hot = playable && hovered(x + 8, y, cw - 16, ch);
    drawCard(ctx, c, x, y, cw, ch, {
      angle: (i - (n - 1) / 2) * 0.035,
      lift: hot ? 34 : 0,
      glow: hot,
      dim: !playable,
      keyHint: String(i + 1),
    });
    if (playable) hits.push({ x: x + 6, y: y - 36, w: cw - 12, h: ch, action: 'play', data: i });
  });
  fxLayer(ctx, s);
}

function rewardScreen(ctx, s) {
  backdrop(ctx, s, 1.1);
  topBar(ctx, s);
  const r = s.reward;
  ctx.save();
  ctx.shadowColor = 'rgba(255,170,70,0.7)'; ctx.shadowBlur = 26;
  text(ctx, 'VICTORY', 640, 128, 64, '#ffe9c4', 'center', 700, FONT);
  ctx.restore();
  text(ctx, `${r.foeName} falls. Spoils: ${r.gold} gold${r.relic ? ` and the ${RELIC_BY_ID[r.relic].name}` : ''}.`,
    640, 172, 18, '#ffd9b0', 'center', 600);
  if (r.relic) {
    panel(ctx, 440, 192, 400, 54, 'rgba(52,32,18,0.92)', '#ffd166');
    suitIcon(ctx, RELIC_BY_ID[r.relic].icon === 'shield' ? 'crown' : RELIC_BY_ID[r.relic].icon, 472, 219, 15, '#ffd166');
    text(ctx, `${RELIC_BY_ID[r.relic].name} — ${RELIC_BY_ID[r.relic].text}`, 672, 220, 15, '#ffe9c4', 'center', 600);
  }
  text(ctx, 'Draft one card into your deck (or skip for 15 gold):', 640, r.relic ? 278 : 232, 18, INK, 'center', 600);
  const y = r.relic ? 302 : 262;
  r.cards.forEach((id, i) => {
    const x = 640 - 82 + (i - 1) * 230;
    const hot = hovered(x, y, 164, 230);
    drawCard(ctx, { id, forged: false }, x, y, 164, 230, { lift: hot ? 14 : 0, glow: hot, keyHint: String(i + 1) });
    hits.push({ x, y: y - 16, w: 164, h: 246, action: 'reward', data: id });
  });
  button(ctx, 545, 620, 190, 50, 'Skip · +15 gold', 'reward', null, { px: 17 });
  messagePill(ctx, s, 592);
}

function deckGrid(ctx, s, action, title, subtitle, filter = () => true) {
  panel(ctx, 140, 84, 1000, 560, 'rgba(20,11,17,0.96)');
  text(ctx, title, 640, 122, 30, '#ffe9c4', 'center', 700, FONT);
  text(ctx, subtitle, 640, 154, 15.5, DIM, 'center', 500);
  const cols = 8, cw = 112, ch = 157;
  s.deck.forEach((c, i) => {
    const x = 176 + (i % cols) * (cw + 12);
    const y = 178 + Math.floor(i / cols) * (ch + 14);
    if (y + ch > 640) return;
    const ok = filter(c);
    const hot = ok && action && hovered(x, y, cw, ch);
    drawCard(ctx, c, x, y, cw, ch, { lift: hot ? 8 : 0, glow: hot, dim: !ok, flavor: false });
    if (ok && action) hits.push({ x, y: y - 10, w: cw, h: ch + 10, action, data: i });
  });
}

function merchantScreen(ctx, s) {
  backdrop(ctx, s);
  topBar(ctx, s);
  const shop = s.shop;
  if (shop.mode) {
    deckGrid(ctx, s, 'shopDeck',
      shop.mode === 'forge' ? `Forge a card (+${shop.forgePrice} gold)` : `Burn a card (${shop.burnPrice} gold)`,
      shop.mode === 'forge' ? 'Choose an unforged card to upgrade forever.' : 'Choose a card to remove from your deck forever.',
      (c) => shop.mode === 'burn' || !c.forged);
    button(ctx, 565, 652, 150, 46, 'Back', 'shopBack', null, { px: 17 });
    messagePill(ctx, s, 96);
    return;
  }
  text(ctx, 'The Ash Merchant', 640, 116, 40, '#ffe9c4', 'center', 700, FONT);
  text(ctx, '“Everything here was someone’s last card once. Prices are fair. Mostly.”', 640, 150, 16, DIM, 'center', 500);
  shop.cards.forEach((item, i) => {
    const x = 250 + i * 250, y = 186;
    const afford = s.gold >= item.price && !item.sold;
    const hot = afford && hovered(x, y, 180, 252);
    drawCard(ctx, { id: item.id, forged: false }, x, y, 180, 252, { lift: hot ? 12 : 0, glow: hot, dim: item.sold || !afford });
    if (item.sold) text(ctx, 'SOLD', x + 90, y + 126, 34, '#ff8a8a', 'center', 800, FONT);
    button(ctx, x + 20, y + 264, 140, 44, item.sold ? 'Sold' : `Buy · ${item.price}g`, 'buyCard', i,
      { px: 17, disabled: !afford });
  });
  // side services
  const sx = 1010;
  panel(ctx, sx, 186, 220, 308);
  text(ctx, 'Services', sx + 110, 214, 21, '#ffd166', 'center', 700, FONT);
  if (shop.relic) {
    text(ctx, RELIC_BY_ID[shop.relic.id].name, sx + 110, 250, 16.5, INK, 'center', 700);
    wrap(ctx, RELIC_BY_ID[shop.relic.id].text, sx + 110, 272, 196, 13, DIM, 17, 500);
    button(ctx, sx + 25, 300, 170, 42, shop.relic.sold ? 'Claimed' : `Relic · ${shop.relic.price}g`, 'buyRelic', null,
      { px: 16, disabled: shop.relic.sold || s.gold < shop.relic.price });
  }
  button(ctx, sx + 25, 356, 170, 42, shop.tonic.sold ? 'Drunk' : `Tonic +22 HP · ${shop.tonic.price}g`, 'buyTonic', null,
    { px: 15, disabled: shop.tonic.sold || s.gold < shop.tonic.price });
  button(ctx, sx + 25, 408, 170, 42, `Forge a card · ${shop.forgePrice}g`, 'shopForge', null,
    { px: 15, disabled: s.gold < shop.forgePrice });
  button(ctx, sx + 25, 460, 170, 42, `Burn a card · ${shop.burnPrice}g`, 'shopBurn', null,
    { px: 15, disabled: s.gold < shop.burnPrice || s.deck.length <= 5 });
  // hero + leave
  heroPortrait(ctx, 140, 300, 62, s);
  hpBar(ctx, 55, 382, 170, Math.max(0, s.hp), s.maxHp, `${Math.max(0, s.hp)} / ${s.maxHp} HP`);
  text(ctx, `${s.gold} gold in purse`, 140, 428, 16, '#ffd166', 'center', 700);
  button(ctx, 540, 622, 200, 54, 'Leave the Stall', 'leave', null, { px: 19 });
  messagePill(ctx, s, 584);
}

function restScreen(ctx, s) {
  backdrop(ctx, s, 0.9);
  topBar(ctx, s);
  if (s.restMode === 'forge') {
    deckGrid(ctx, s, 'restForge', 'Forge in the Embers', 'Choose a card to upgrade to its + form, forever.',
      (c) => !c.forged);
    button(ctx, 565, 652, 150, 46, 'Back', 'restBack', null, { px: 17 });
    return;
  }
  text(ctx, 'Ember Rest', 640, 140, 46, '#ffe9c4', 'center', 700, FONT);
  text(ctx, 'A quiet fire in a loud court. The embers offer one kindness.', 640, 182, 17, DIM, 'center', 500);
  // campfire
  const fx0 = 640, fy0 = 430;
  for (let i = 0; i < 5; i++) {
    const wob = Math.sin(s.time * 5 + i * 1.7) * 8;
    suitIcon(ctx, 'flame', fx0 + (i - 2) * 30, fy0 - 44 - Math.abs(i - 2) * -12 + wob * 0.4,
      52 - Math.abs(i - 2) * 9, i === 2 ? '#ffb37a' : '#ff7a3c');
  }
  ctx.strokeStyle = '#5c3a2a'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx0 - 105, fy0 + 26); ctx.lineTo(fx0 + 90, fy0 - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx0 + 105, fy0 + 26); ctx.lineTo(fx0 - 90, fy0 - 8); ctx.stroke();
  heroPortrait(ctx, 400, 360, 66, s);
  hpBar(ctx, 300, 448, 200, Math.max(0, s.hp), s.maxHp, `${Math.max(0, s.hp)} / ${s.maxHp} HP`);
  const heal = Math.round(s.maxHp * 0.4);
  button(ctx, 300, 540, 300, 62, `Rest · Heal ${heal} HP`, 'restHeal', null, { px: 20 });
  button(ctx, 680, 540, 300, 62, 'Forge a Card (+)', 'restForgeMode', null, { px: 20 });
  text(ctx, 'Healing is safe. Forging wins boss fights. Choose like it matters — it does.', 640, 648, 15, DIM, 'center', 500);
  messagePill(ctx, s, 240);
}

function endScreen(ctx, s, won) {
  backdrop(ctx, s, won ? 1.25 : 0.55);
  topBar(ctx, s);
  ctx.save();
  ctx.shadowColor = won ? 'rgba(255,190,80,0.8)' : 'rgba(160,40,40,0.7)';
  ctx.shadowBlur = 30;
  text(ctx, won ? 'THE COURT IS YOURS' : 'THE EMBERS CLAIM YOU', 640, 150, won ? 62 : 56,
    won ? '#ffe9c4' : '#f0c8c0', 'center', 700, FONT);
  ctx.restore();
  text(ctx, won
    ? 'The Ember Sovereign kneels. Ash settles. Somewhere, a new court begins to smoulder.'
    : `${s.lastFoe || 'The court'} ends your climb at Court ${Math.min(8, s.tier + 1)}. The deck remembers. So will you.`,
    640, 202, 17.5, DIM, 'center', 500);
  if (!won) {
    // fallen hero + scattered hand
    heroPortrait(ctx, 640, 330, 72, s);
    ['strike', 'guard', 'ember_poke'].forEach((id, i) => {
      drawCard(ctx, { id, forged: false }, 640 - 62 + (i - 1) * 150, 452 + Math.abs(i - 1) * 14, 124, 174,
        { angle: (i - 1) * 0.22, dim: true, flavor: false });
    });
  } else {
    suitIcon(ctx, 'crown', 640, 320, 74, '#ffd166');
    heroPortrait(ctx, 640, 440, 64, s);
  }
  panel(ctx, 390, won ? 528 : 640 - 96, 500, 86, 'rgba(22,12,18,0.92)');
  const py = won ? 528 : 544;
  text(ctx, `Victories ${s.stats.wins} · Elites felled ${s.stats.elites} · Cards played ${s.stats.cardsPlayed}`, 640, py + 28, 17, INK, 'center', 600);
  text(ctx, `Gold earned ${s.stats.goldEarned} · Deck ${s.deck.length} cards · Relics ${s.relics.length}`, 640, py + 58, 17, '#ffd9b0', 'center', 600);
  button(ctx, 510, 644, 260, 56, 'Climb Again', 'begin', null, { px: 21 });
}

function helpOverlay(ctx) {
  ctx.fillStyle = 'rgba(10,5,9,0.78)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 240, 70, 800, 580, 'rgba(24,14,20,0.97)');
  text(ctx, 'How to Play Emberfall', 640, 116, 34, '#ffe9c4', 'center', 700, FONT);
  const lines = [
    ['The climb', 'Clear 8 courts, then face the Ember Sovereign (96 HP). HP, gold, deck and relics persist between duels.'],
    ['Each turn', 'You have 3 Energy and draw 5 cards. Play cards with the mouse or keys 1–9, then End Turn (E). Unplayed cards are discarded.'],
    ['Intent cards', 'Your foe’s next move is always face-up with exact numbers. Block the big hit, race the buff, or let Burn finish the job.'],
    ['Block & status', 'Block absorbs damage, then fades. Burn ticks each turn and decays. Weak: −25% damage dealt. Vulnerable: +50% taken. Strength: +damage per hit. Thorns/Plated/Regen reward patience.'],
    ['Suits', 'Ember (flame) burns · Tide (wave) draws · Thorn (leaf) blocks · Star (star) bends numbers. Shape and colour both tell the suit.'],
    ['Roads', 'Duels draft 1 of 3 cards. Elites drop relics. Merchants sell, forge (+) and burn cards. Ember rests heal 40% or forge.'],
    ['Keys', '1–9 play · E end turn · D deck · H help · M mute · P/Esc pause.'],
  ];
  let y = 158;
  for (const [head, body] of lines) {
    text(ctx, head, 292, y + 8, 17, '#ffb37a', 'left', 700, FONT);
    ctx.font = SANS(15.5, 500);
    // left-aligned wrap
    const words = body.split(' ');
    let line = '', ly = y;
    for (const word of words) {
      const trial = line ? `${line} ${word}` : word;
      if (ctx.measureText(trial).width > 560 && line) {
        text(ctx, line, 430, ly + 8, 15.5, INK, 'left', 500);
        line = word; ly += 21;
      } else line = trial;
    }
    if (line) text(ctx, line, 430, ly + 8, 15.5, INK, 'left', 500);
    y = ly + 38;
  }
  button(ctx, 555, 592, 170, 46, 'Close (H)', 'help', null, { px: 17 });
}
function pauseOverlay(ctx, s) {
  ctx.fillStyle = 'rgba(10,5,9,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 210, 400, 300, 'rgba(24,14,20,0.97)');
  text(ctx, 'Paused', 640, 272, 42, '#ffe9c4', 'center', 700, FONT);
  text(ctx, 'The court holds its breath.', 640, 312, 16, DIM, 'center', 500);
  button(ctx, 520, 348, 240, 54, 'Resume (P)', 'pause', null, { px: 19 });
  button(ctx, 520, 420, 240, 54, s.muted ? 'Unmute (M)' : 'Mute (M)', 'mute', null, { px: 19 });
}

export function render(ctx, s, mousePos) {
  mouse = mousePos;
  hits.length = 0;
  ctx.save();
  if (s.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake * 0.7);
  }
  if (s.screen === 'title') titleScreen(ctx, s);
  else if (s.screen === 'map') mapScreen(ctx, s);
  else if (s.screen === 'duel') duelScreen(ctx, s);
  else if (s.screen === 'reward') rewardScreen(ctx, s);
  else if (s.screen === 'merchant') merchantScreen(ctx, s);
  else if (s.screen === 'rest') restScreen(ctx, s);
  else if (s.screen === 'champion') endScreen(ctx, s, true);
  else if (s.screen === 'defeat') endScreen(ctx, s, false);
  else backdrop(ctx, s);
  if (s.screen !== 'duel') fxLayer(ctx, s);
  ctx.restore();
  if (s.overlay === 'help') helpOverlay(ctx);
  else if (s.overlay === 'deck') {
    ctx.fillStyle = 'rgba(10,5,9,0.78)'; ctx.fillRect(0, 0, W, H);
    deckGrid(ctx, s, null, 'Your Deck', `${s.deck.length} cards · forged cards carry a + · press D or Esc to close`);
    button(ctx, 565, 652, 150, 46, 'Close (D)', 'deck', null, { px: 17 });
  }
  if (s.paused) pauseOverlay(ctx, s);
}
