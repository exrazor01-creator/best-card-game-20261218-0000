// Emberfall engine: pure game state and rules, no DOM, no canvas.
// The renderer reads `state`; main.js feeds it clicks and keys. Keeping the
// rules DOM-free means the same code can be simulated headlessly for balance.

import { CARDS, CARD_BY_ID, STARTER_DECK, FOES, RELICS, RELIC_BY_ID } from './data.js';

// Seeded RNG (mulberry32) so a ?seed= run is reproducible and screenshots
// stage the same duel every time.
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    range: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
  };
}

let uid = 1;
export const inst = (id, forged = false) => ({ uid: uid++, id, forged });
export const cardOf = (c) => CARD_BY_ID[c.id];
export const fxOf = (c) => {
  const card = CARD_BY_ID[c.id];
  return c.forged ? { ...card.fx, ...card.up } : card.fx;
};

export function newRun(seed) {
  const rng = makeRng(seed);
  return {
    seed, rng,
    screen: 'title', overlay: null, paused: false, muted: false,
    tier: 0, // crossroads cleared so far; boss after 8
    hp: 72, maxHp: 72, gold: 90,
    deck: STARTER_DECK.map((id) => inst(id)),
    relics: [],
    nodes: [], duel: null, reward: null, shop: null,
    stats: { duels: 0, wins: 0, cardsPlayed: 0, goldEarned: 0, elites: 0 },
    message: '', messageT: 0,
    fx: [], // floating texts / bursts the renderer animates: {x,y,text,color,t,life,kind}
    shake: 0, time: 0,
    lastFoe: null, result: null,
  };
}

export const hasRelic = (s, id) => s.relics.includes(id);
const hookSum = (s, key) => s.relics.reduce((n, id) => n + (RELIC_BY_ID[id].hook[key] || 0), 0);

export function say(s, text) { s.message = text; s.messageT = 3.2; }
export function floatText(s, x, y, text, color = '#ffe9c4', kind = 'text') {
  s.fx.push({ x, y, text, color, kind, t: 0, life: kind === 'burst' ? 0.7 : 1.15 });
}

// ---------- crossroads ----------
export function rollNodes(s) {
  if (s.tier >= 8) { s.nodes = [{ type: 'boss' }]; return; }
  const pool = ['duel', 'duel', 'elite', 'merchant', 'rest'];
  const nodes = [{ type: 'duel' }];
  const rest = s.rng.shuffle([...pool]);
  for (const t of rest) {
    if (nodes.length >= 3) break;
    if (t === 'merchant' && s.tier === 0) continue; // nothing to spend on yet
    if (!nodes.some((n) => n.type === t) || t === 'duel') nodes.push({ type: t });
  }
  while (nodes.length < 3) nodes.push({ type: 'duel' });
  s.nodes = s.rng.shuffle(nodes.slice(0, 3));
}

export function beginRun(s) {
  const fresh = newRun(s.seed);
  Object.assign(s, fresh, { muted: s.muted, screen: 'map' });
  rollNodes(s);
  say(s, 'Eight courts stand between you and the Sovereign. Choose a road.');
}

// ---------- duel setup ----------
function foeForTier(s, elite, boss) {
  if (boss) return FOES[FOES.length - 1];
  const idx = Math.min(FOES.length - 2, Math.floor((s.tier / 8) * (FOES.length - 1)) + s.rng.int(2));
  return FOES[Math.max(0, idx)];
}

export function startDuel(s, kind) {
  const boss = kind === 'boss', elite = kind === 'elite';
  const base = foeForTier(s, elite, boss);
  const hpScale = (elite ? 1.32 : 1) * (1 + s.tier * 0.045);
  const maxHp = Math.round(base.hp * (boss ? 1 : hpScale));
  const foe = {
    ...base, maxHp, hp: maxHp, block: 0, elite, boss,
    str: 0, weak: 0, vuln: 0, burn: hookSum(s, 'foeBurn'), thorns: 0,
    moveIdx: s.rng.int(base.moves.length), intent: null,
  };
  s.duel = {
    kind, foe, turn: 0, phase: 'player', energy: 3, maxEnergy: 3,
    drawPile: s.rng.shuffle(s.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhausted: [],
    block: hookSum(s, 'block'), str: hookSum(s, 'str'),
    weak: 0, vuln: 0, burn: 0, thorns: hookSum(s, 'thorns'),
    regen: 0, plated: 0, retainBlock: false,
    foeHand: 5, log: [], over: false,
  };
  s.stats.duels++;
  if (elite) s.stats.elites++;
  s.screen = 'duel';
  nextIntent(s);
  startPlayerTurn(s, true);
  say(s, `${base.name} — ${base.title}. ${base.quote}`);
}

function nextIntent(s) {
  const d = s.duel, foe = d.foe;
  const move = foe.moves[foe.moveIdx % foe.moves.length];
  foe.moveIdx++;
  const dmgBonus = (foe.elite ? 2 : 0) + Math.floor(s.tier / 3);
  foe.intent = { ...move, dmg: move.dmg ? move.dmg + dmgBonus : 0 };
}

// Exact damage a hit will deal after Strength / Weak / Vulnerable, so the
// intent card and the floating numbers always tell the truth.
export function hitDamage(base, attacker, defender) {
  let dmg = base + (attacker.str || 0);
  if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

function dealDamage(s, target, amount, x, y) {
  // target: 'foe' | 'player'
  const d = s.duel;
  const holder = target === 'foe' ? d.foe : d;
  let left = amount;
  if (holder.block > 0) {
    const absorbed = Math.min(holder.block, left);
    holder.block -= absorbed; left -= absorbed;
    if (absorbed > 0) floatText(s, x, y - 26, `Blocked ${absorbed}`, '#9fd8ff');
  }
  if (left > 0) {
    if (target === 'foe') d.foe.hp -= left; else s.hp -= left;
    floatText(s, x, y, `-${left}`, target === 'foe' ? '#ffb37a' : '#ff8a8a');
    s.shake = Math.max(s.shake, target === 'player' ? 7 : 4);
  } else if (amount > 0) {
    floatText(s, x, y, 'Fully blocked', '#9fd8ff');
  }
  floatText(s, x, y - 8, '', '#ff7a3c', 'burst');
  return left;
}

function drawCards(s, n) {
  const d = s.duel;
  for (let i = 0; i < n; i++) {
    if (d.hand.length >= 10) return;
    if (!d.drawPile.length) {
      if (!d.discard.length) return;
      d.drawPile = s.rng.shuffle(d.discard.splice(0));
      say(s, 'Discard shuffled back into the draw pile.');
    }
    d.hand.push(d.drawPile.pop());
  }
}

function startPlayerTurn(s, first = false) {
  const d = s.duel;
  d.turn++;
  d.phase = 'player';
  d.energy = d.maxEnergy + (first ? hookSum(s, 'firstEnergy') : 0);
  if (!d.retainBlock) d.block = first ? d.block : 0;
  d.retainBlock = false;
  if (d.plated > 0) d.block += d.plated;
  if (d.regen > 0) { s.hp = Math.min(s.maxHp, s.hp + d.regen); floatText(s, 300, 330, `+${d.regen} HP`, '#9fe8a8'); }
  if (d.burn > 0) {
    s.hp -= d.burn;
    floatText(s, 300, 300, `Burn -${d.burn}`, '#ff9a5c');
    d.burn = Math.max(0, d.burn - 1);
  }
  if (d.weak > 0) d.weak--;
  if (d.vuln > 0) d.vuln--;
  drawCards(s, 5 + (first ? hookSum(s, 'firstDraw') : 0));
  checkDuelEnd(s);
}

export function canPlay(s, c) {
  const d = s.duel;
  return d && d.phase === 'player' && !d.over && CARD_BY_ID[c.id].cost <= d.energy;
}

export function playCard(s, handIndex) {
  const d = s.duel;
  if (!d || d.phase !== 'player' || d.over) return false;
  const c = d.hand[handIndex];
  if (!c || !canPlay(s, c)) { say(s, 'Not enough Energy for that card.'); return false; }
  const card = CARD_BY_ID[c.id], fx = fxOf(c);
  d.hand.splice(handIndex, 1);
  d.energy -= card.cost;
  s.stats.cardsPlayed++;
  d.log.unshift(`${card.name}${c.forged ? '+' : ''}`);
  if (fx.foeBlockDown) { d.foe.block = 0; floatText(s, 980, 250, 'Block shattered', '#c99aff'); }
  if (fx.dmg) {
    const hits = fx.hits || 1;
    for (let i = 0; i < hits; i++) {
      dealDamage(s, 'foe', hitDamage(fx.dmg, d, d.foe), 980 + (i - (hits - 1) / 2) * 46, 270 - i * 8);
      if (d.foe.hp <= 0) break;
      if (d.foe.thorns > 0) dealDamage(s, 'player', d.foe.thorns, 300, 300);
    }
  }
  if (fx.block) { d.block += fx.block; floatText(s, 300, 360, `+${fx.block} Block`, '#9fd8ff'); }
  if (fx.burn) { d.foe.burn += fx.burn; floatText(s, 980, 215, `Burn ${d.foe.burn}`, '#ff9a5c'); }
  if (fx.weak) { d.foe.weak += fx.weak; floatText(s, 980, 215, `Weak ${d.foe.weak}`, '#c4ecfa'); }
  if (fx.vuln) { d.foe.vuln += fx.vuln; floatText(s, 980, 215, `Vulnerable ${d.foe.vuln}`, '#ecdfff'); }
  if (fx.str) { d.str += fx.str; floatText(s, 300, 275, `+${fx.str} Strength`, '#ffd9b0'); }
  if (fx.thorns) d.thorns += fx.thorns;
  if (fx.plated) d.plated += fx.plated;
  if (fx.regen) d.regen += fx.regen;
  if (fx.retainBlock) d.retainBlock = true;
  if (fx.energy) d.energy += fx.energy;
  if (fx.heal) s.hp = Math.min(s.maxHp, s.hp + fx.heal);
  if (fx.gold) { s.gold += fx.gold; s.stats.goldEarned += fx.gold; }
  if (fx.selfDmg) { s.hp -= fx.selfDmg; floatText(s, 300, 300, `-${fx.selfDmg} HP`, '#ff8a8a'); }
  if (fx.draw) drawCards(s, fx.draw);
  (fx.exhaust || card.type === 'Power' ? d.exhausted : d.discard).push(c);
  checkDuelEnd(s);
  return true;
}

export function endTurn(s) {
  const d = s.duel;
  if (!d || d.phase !== 'player' || d.over) return;
  d.discard.push(...d.hand.splice(0));
  d.phase = 'foe';
  // Burn ticks on the foe at the start of its turn, then decays.
  if (d.foe.burn > 0) {
    d.foe.hp -= d.foe.burn;
    floatText(s, 980, 240, `Burn -${d.foe.burn}`, '#ff9a5c');
    d.foe.burn = Math.max(0, d.foe.burn - 1);
    if (checkDuelEnd(s)) return;
  }
  const move = d.foe.intent;
  d.log.unshift(`${d.foe.name}: ${move.name}`);
  if (move.kind === 'attack') {
    for (let i = 0; i < (move.hits || 1); i++) {
      dealDamage(s, 'player', hitDamage(move.dmg, d.foe, d), 300 + i * 40, 300);
      if (d.thorns > 0 && d.foe.hp > 0) dealDamage(s, 'foe', d.thorns, 980, 300);
      if (s.hp <= 0 || d.foe.hp <= 0) break;
    }
  } else if (move.kind === 'guard') {
    d.foe.block += move.block;
    floatText(s, 980, 330, `+${move.block} Block`, '#9fd8ff');
  } else if (move.kind === 'buff') {
    d.foe.str += move.str;
    floatText(s, 980, 240, `+${move.str} Strength`, '#ffd9b0');
  } else if (move.kind === 'hex') {
    if (move.weak) { d.weak += move.weak; floatText(s, 300, 240, `Weak ${d.weak}`, '#c4ecfa'); }
    if (move.vuln) { d.vuln += move.vuln; floatText(s, 300, 215, `Vulnerable ${d.vuln}`, '#ecdfff'); }
  } else if (move.kind === 'burn') {
    d.burn += move.burn;
    floatText(s, 300, 240, `Burn ${d.burn}`, '#ff9a5c');
  }
  if (d.foe.weak > 0) d.foe.weak--;
  if (d.foe.vuln > 0) d.foe.vuln--;
  d.foe.block = move.kind === 'guard' ? d.foe.block : 0;
  if (checkDuelEnd(s)) return;
  nextIntent(s);
  startPlayerTurn(s);
}

function checkDuelEnd(s) {
  const d = s.duel;
  if (!d || d.over) return true;
  if (s.hp <= 0) {
    s.hp = 0; d.over = true; s.lastFoe = d.foe.name;
    s.result = { won: false };
    s.screen = 'defeat';
    return true;
  }
  if (d.foe.hp <= 0) {
    d.over = true;
    s.stats.wins++;
    const gold = (d.foe.boss ? 120 : d.foe.elite ? 55 : 32) + s.rng.range(0, 14) + hookSum(s, 'goldBonus');
    s.gold += gold; s.stats.goldEarned += gold;
    const heal = hookSum(s, 'healAfter');
    if (heal) s.hp = Math.min(s.maxHp, s.hp + heal);
    s.lastFoe = d.foe.name;
    if (d.foe.boss) {
      s.result = { won: true, gold };
      s.screen = 'champion';
      return true;
    }
    const relic = d.foe.elite ? offerRelic(s) : null;
    s.reward = { gold, cards: draftChoices(s), relic, foeName: d.foe.name, elite: d.foe.elite };
    s.screen = 'reward';
    return true;
  }
  return false;
}

function weightedCard(s) {
  const pool = CARDS.filter((c) => c.rarity !== 'starter');
  const weights = { common: 55, uncommon: 32, rare: 13 };
  let total = pool.reduce((n, c) => n + weights[c.rarity], 0);
  let roll = s.rng.next() * total;
  for (const c of pool) { roll -= weights[c.rarity]; if (roll <= 0) return c; }
  return pool[0];
}
export function draftChoices(s) {
  const out = [], seen = new Set();
  while (out.length < 3) {
    const c = weightedCard(s);
    if (!seen.has(c.id)) { seen.add(c.id); out.push(c.id); }
  }
  return out;
}
function offerRelic(s) {
  const left = RELICS.filter((r) => !s.relics.includes(r.id));
  return left.length ? s.rng.pick(left).id : null;
}
export function gainRelic(s, id) {
  if (!id || s.relics.includes(id)) return;
  s.relics.push(id);
  const hook = RELIC_BY_ID[id].hook;
  if (hook.maxHp) { s.maxHp += hook.maxHp; s.hp += hook.maxHp; }
}

export function takeReward(s, cardId) {
  if (cardId) s.deck.push(inst(cardId));
  else s.gold += 15;
  if (s.reward?.relic) gainRelic(s, s.reward.relic);
  s.reward = null; s.duel = null;
  s.tier++;
  s.screen = 'map';
  rollNodes(s);
  say(s, s.tier >= 8 ? 'Only the Throne remains.' : `Court ${s.tier} cleared. The road forks again.`);
}

// ---------- merchant & rest ----------
export function openMerchant(s) {
  const discount = 1 - hookSum(s, 'discount');
  const price = (base) => Math.max(5, Math.round(base * discount));
  s.shop = {
    cards: draftChoices(s).map((id) => ({
      id, price: price({ common: 45, uncommon: 70, rare: 110 }[CARD_BY_ID[id].rarity]), sold: false,
    })),
    relic: (() => { const id = offerRelic(s); return id ? { id, price: price(140), sold: false } : null; })(),
    tonic: { price: price(40), sold: false },
    forgePrice: price(60), burnPrice: price(50),
    mode: null, // 'forge' | 'burn' while picking a deck card
  };
  s.screen = 'merchant';
}
export function buyShopCard(s, i) {
  const item = s.shop.cards[i];
  if (!item || item.sold || s.gold < item.price) return false;
  s.gold -= item.price; item.sold = true;
  s.deck.push(inst(item.id));
  say(s, `${CARD_BY_ID[item.id].name} joins your deck.`);
  return true;
}
export function buyShopRelic(s) {
  const r = s.shop.relic;
  if (!r || r.sold || s.gold < r.price) return false;
  s.gold -= r.price; r.sold = true;
  gainRelic(s, r.id);
  say(s, `Relic claimed: ${RELIC_BY_ID[r.id].name}.`);
  return true;
}
export function buyTonic(s) {
  const t = s.shop.tonic;
  if (t.sold || s.gold < t.price) return false;
  s.gold -= t.price; t.sold = true;
  s.hp = Math.min(s.maxHp, s.hp + 22);
  say(s, 'The tonic burns pleasantly. +22 HP.');
  return true;
}
export function shopDeckAction(s, deckIndex) {
  const shop = s.shop;
  if (!shop?.mode) return false;
  const c = s.deck[deckIndex];
  if (!c) return false;
  if (shop.mode === 'forge') {
    if (c.forged || s.gold < shop.forgePrice) { say(s, c.forged ? 'Already forged.' : 'Not enough gold.'); return false; }
    s.gold -= shop.forgePrice; c.forged = true;
    say(s, `${CARD_BY_ID[c.id].name} forged to +.`);
  } else {
    if (s.deck.length <= 5 || s.gold < shop.burnPrice) { say(s, 'Your deck is too thin to burn more.'); return false; }
    s.gold -= shop.burnPrice;
    s.deck.splice(deckIndex, 1);
    say(s, `${CARD_BY_ID[c.id].name} burned to ash.`);
  }
  shop.mode = null;
  return true;
}
export function leaveNode(s) {
  s.shop = null; s.duel = null;
  s.tier++;
  s.screen = 'map';
  rollNodes(s);
  say(s, s.tier >= 8 ? 'Only the Throne remains.' : 'The road forks again.');
}
export function restHeal(s) {
  const amount = Math.round(s.maxHp * 0.4);
  s.hp = Math.min(s.maxHp, s.hp + amount);
  say(s, `Ember rest: +${amount} HP.`);
  leaveNode(s);
}
export function restForge(s, deckIndex) {
  const c = s.deck[deckIndex];
  if (!c || c.forged) return false;
  c.forged = true;
  say(s, `${CARD_BY_ID[c.id].name} forged in the embers.`);
  leaveNode(s);
  return true;
}

export function chooseNode(s, node) {
  if (node.type === 'duel' || node.type === 'elite' || node.type === 'boss') startDuel(s, node.type);
  else if (node.type === 'merchant') openMerchant(s);
  else if (node.type === 'rest') { s.screen = 'rest'; s.restMode = null; }
}

// ---------- staged scenes for screenshots ----------
export function stageShot(s, name) {
  beginRun(s);
  s.message = ''; s.messageT = 0;
  if (name === 'title') { s.screen = 'title'; return; }
  if (name === 'defeat') {
    s.tier = 6; s.hp = 0; s.lastFoe = 'Ember Warden';
    s.deck.push(inst('starfall', true), inst('pyre_heart'));
    s.relics = ['ember_crown', 'tide_pearl', 'briar_heart'];
    s.stats = { duels: 7, wins: 6, cardsPlayed: 74, goldEarned: 286, elites: 2 };
    s.result = { won: false };
    s.screen = 'defeat';
    return;
  }
  // A mid-run deck so duel/victory shots show real drafted cards and relics.
  s.tier = 4; s.hp = 51; s.gold = 137;
  s.deck = ['strike', 'strike', 'guard', 'guard', 'ember_poke', 'tide_step']
    .map((id) => inst(id))
    .concat([inst('cinder_lash', true), inst('deep_breath'), inst('briar_wall'),
      inst('expose'), inst('thorn_coat'), inst('comet_dance'), inst('flare_guard')]);
  s.relics = ['ember_crown', 'tide_pearl', 'ashen_aegis'];
  s.stats = { duels: 5, wins: 4, cardsPlayed: 48, goldEarned: 214, elites: 1 };
  if (name === 'victory') {
    s.reward = { gold: 58, cards: ['starfall', 'verdant_ward', 'tidal_wave'], relic: 'phoenix_feather', foeName: 'Thorn Duelist', elite: true };
    s.screen = 'reward';
    return;
  }
  startDuel(s, 'elite');
  // Put a photogenic, decision-rich hand on the table, against a named foe
  // whose intent and message agree with each other.
  const d = s.duel;
  const duelist = FOES.find((f) => f.id === 'duelist');
  Object.assign(d.foe, {
    id: duelist.id, name: duelist.name, title: duelist.title,
    hue: duelist.hue, kind: duelist.kind, quote: duelist.quote,
    maxHp: 72, hp: 45,
  });
  d.hand = [inst('cinder_lash', true), inst('briar_wall'), inst('expose'), inst('deep_breath'), inst('comet_dance')];
  d.energy = 3; d.block = 8; d.str = 1; d.turn = 3;
  d.foe.burn = 3; d.foe.vuln = 1;
  d.foe.intent = { name: 'Thorn Riposte', kind: 'attack', dmg: 13, hits: 1 };
  s.message = 'The Thorn Duelist winds up a riposte — block it, or race the Burn?';
  s.messageT = 99;
}
