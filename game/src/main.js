// Emberfall bootstrap: canvas scaling, input dispatch against the
// renderer's hitboxes, the animation clock, and ?shot= staging for
// screenshots. All rules live in engine.js; all drawing in render.js.

import {
  newRun, beginRun, chooseNode, playCard, endTurn, takeReward,
  buyShopCard, buyShopRelic, buyTonic, shopDeckAction, leaveNode,
  restHeal, restForge, stageShot, canPlay,
} from './engine.js';
import { render, hits, W, H } from './render.js';
import { sfx } from './audio.js';
import { CARD_BY_ID } from './data.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261218;
const shot = params.get('shot');

const state = newRun(seed);
state.muted = false;
if (shot) stageShot(state, shot);

// Letterbox the fixed 1280x720 stage into any window, crisp on retina.
let scale = 1, offsetX = 0, offsetY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  scale = Math.min(canvas.width / W, canvas.height / H);
  offsetX = (canvas.width - W * scale) / 2;
  offsetY = (canvas.height - H * scale) / 2;
}
addEventListener('resize', resize);
resize();

const mouse = { x: -99, y: -99 };
function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}
canvas.addEventListener('mousemove', (e) => { Object.assign(mouse, toStage(e)); });
canvas.addEventListener('touchstart', (e) => {
  const t = e.touches[0];
  Object.assign(mouse, toStage(t));
}, { passive: true });

function announce() {
  const d = state.duel;
  statusEl.textContent = state.screen === 'duel' && d
    ? `${d.foe.name} ${Math.max(0, d.foe.hp)} HP, intent ${d.foe.intent.name}. ` +
      `You ${Math.max(0, state.hp)} HP, ${d.energy} energy, hand: ${d.hand.map((c) => CARD_BY_ID[c.id].name).join(', ')}.`
    : `Emberfall, screen ${state.screen}, court ${Math.min(8, state.tier + 1)}, ${state.hp} HP, ${state.gold} gold.`;
}

function act(action, data) {
  sfx.unlock();
  const s = state;
  switch (action) {
    case 'begin': beginRun(s); sfx.draft(); break;
    case 'help': s.overlay = s.overlay === 'help' ? null : 'help'; sfx.click(); break;
    case 'deck':
      if (s.screen !== 'title') { s.overlay = s.overlay === 'deck' ? null : 'deck'; sfx.deal(); }
      break;
    case 'mute': s.muted = sfx.setMuted(!s.muted); break;
    case 'pause': s.paused = !s.paused; sfx.click(); break;
    case 'node': chooseNode(s, s.nodes[data]); sfx.click(); break;
    case 'play': {
      const c = s.duel?.hand[data];
      if (c && canPlay(s, c)) {
        const card = CARD_BY_ID[c.id];
        if (playCard(s, data)) {
          if (card.type === 'Attack') sfx.attack();
          else if (card.suit === 'ember') sfx.burn();
          else sfx.play();
          if (s.screen === 'reward' || s.screen === 'champion') sfx.victory();
          if (s.screen === 'defeat') sfx.defeat();
        }
      }
      break;
    }
    case 'endTurn': {
      const hpBefore = s.hp;
      endTurn(s);
      if (s.hp < hpBefore) sfx.hurt(); else sfx.turn();
      if (s.screen === 'defeat') sfx.defeat();
      if (s.screen === 'reward' || s.screen === 'champion') sfx.victory();
      break;
    }
    case 'reward': takeReward(s, data); sfx.draft(); break;
    case 'buyCard': if (buyShopCard(s, data)) sfx.gold(); break;
    case 'buyRelic': if (buyShopRelic(s)) sfx.draft(); break;
    case 'buyTonic': if (buyTonic(s)) sfx.gold(); break;
    case 'shopForge': s.shop.mode = 'forge'; sfx.click(); break;
    case 'shopBurn': s.shop.mode = 'burn'; sfx.click(); break;
    case 'shopBack': s.shop.mode = null; sfx.click(); break;
    case 'shopDeck': if (shopDeckAction(s, data)) sfx.forge(); break;
    case 'leave': leaveNode(s); sfx.click(); break;
    case 'restHeal': restHeal(s); sfx.draft(); break;
    case 'restForgeMode': s.restMode = 'forge'; sfx.click(); break;
    case 'restBack': s.restMode = null; sfx.click(); break;
    case 'restForge': if (restForge(s, data)) sfx.forge(); break;
    default: break;
  }
  announce();
}

canvas.addEventListener('click', (e) => {
  Object.assign(mouse, toStage(e));
  // Later hitboxes were drawn on top, so search back to front.
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h) {
      act(h.action, h.data);
      return;
    }
  }
});

addEventListener('keydown', (e) => {
  const s = state;
  const key = e.key.toLowerCase();
  if (key === 'm') { act('mute'); return; }
  if (key === 'h') { act('help'); return; }
  if (key === 'p') { act('pause'); return; }
  if (key === 'escape') {
    if (s.overlay) s.overlay = null;
    else if (s.paused) s.paused = false;
    else act('pause');
    return;
  }
  if (s.paused || s.overlay === 'help') return;
  if (key === 'd') { act('deck'); return; }
  if (s.overlay) return;
  if (key === 'e' && s.screen === 'duel') { act('endTurn'); return; }
  if (key === 'enter' && (s.screen === 'title' || s.screen === 'defeat' || s.screen === 'champion')) { act('begin'); return; }
  const num = Number(key);
  if (Number.isInteger(num) && num >= 1 && num <= 9) {
    if (s.screen === 'duel') act('play', num - 1);
    else if (s.screen === 'map' && s.nodes[num - 1]) act('node', num - 1);
    else if (s.screen === 'reward' && s.reward.cards[num - 1]) act('reward', s.reward.cards[num - 1]);
  }
});

// Animation clock: message/fx decay, shake settle, continuous redraw so
// embers, portraits and hover states stay alive.
let last = performance.now();
let shotFrames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    state.time += dt;
    if (state.messageT > 0 && state.messageT < 90) state.messageT -= dt;
    state.shake *= Math.pow(0.0018, dt);
    if (state.shake < 0.05) state.shake = 0;
    for (const f of state.fx) f.t += dt;
    state.fx = state.fx.filter((f) => f.t < f.life);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#120b10';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  render(ctx, state, mouse);
  if (shot && ++shotFrames === 24) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
announce();

// Test/inspection surface: the playtest drives real mouse and keys, and
// reads this to decide what a human player would do next.
window.__game = state;
window.__hits = hits;
window.__act = act;
