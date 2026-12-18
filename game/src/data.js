// Emberfall — The Ashen Court: all content tables.
// Four suits, told apart by colour AND shape so the hand reads at a glance:
//   Ember (flame) burns over time · Tide (wave) draws and flows
//   Thorn (leaf) blocks and punishes · Star (star) bends the numbers.
// A card's `fx` is interpreted by engine.js; `up` overrides fields when the
// card has been forged (+). Text is generated from fx, never hand-written,
// so the printed numbers can never drift from what the card actually does.

export const SUITS = {
  ember: { name: 'Ember', color: '#ff7a3c', deep: '#7a2c12', pale: '#ffd9b0', shape: 'flame' },
  tide:  { name: 'Tide',  color: '#3fb6d9', deep: '#144a63', pale: '#c4ecfa', shape: 'wave' },
  thorn: { name: 'Thorn', color: '#7ec850', deep: '#2e5518', pale: '#dff3c8', shape: 'leaf' },
  star:  { name: 'Star',  color: '#c99aff', deep: '#4a2a7a', pale: '#ecdfff', shape: 'star' },
  court: { name: 'Court', color: '#e8c268', deep: '#6e5416', pale: '#f7ead0', shape: 'crown' },
};

// fx vocabulary: dmg (per hit), hits, block, draw, energy, burn, weak, vuln,
// str (self Strength), heal, gold, thorns, regen, plated, exhaust (self),
// selfDmg, foeBlockDown (strip foe Block), retainBlock (Block survives a turn).
const C = (id, name, suit, cost, type, rarity, fx, up, flavor) =>
  ({ id, name, suit, cost, type, rarity, fx, up, flavor });

export const CARDS = [
  // ---- starters (the deck you climb with) ----
  C('strike', 'Court Strike', 'court', 1, 'Attack', 'starter', { dmg: 6 }, { dmg: 9 }, 'The first lesson of the court.'),
  C('guard', 'Ashen Guard', 'court', 1, 'Skill', 'starter', { block: 5 }, { block: 8 }, 'Ash remembers being a wall.'),
  C('ember_poke', 'Ember Poke', 'ember', 1, 'Attack', 'starter', { dmg: 4, burn: 2 }, { dmg: 6, burn: 3 }, 'It keeps hurting after you leave.'),
  C('tide_step', 'Tide Step', 'tide', 0, 'Skill', 'starter', { block: 3, draw: 1 }, { block: 5, draw: 1 }, 'Move like water, think like rain.'),

  // ---- Ember: damage now, Burn later ----
  C('cinder_lash', 'Cinder Lash', 'ember', 1, 'Attack', 'common', { dmg: 7, burn: 2 }, { dmg: 10, burn: 3 }, 'A whip of banked coals.'),
  C('kindle', 'Kindle', 'ember', 0, 'Skill', 'common', { burn: 3 }, { burn: 5 }, 'Small fire, long memory.'),
  C('flare_guard', 'Flare Guard', 'ember', 1, 'Skill', 'common', { block: 6, burn: 2 }, { block: 9, burn: 3 }, 'Stand behind the fire.'),
  C('double_spark', 'Double Spark', 'ember', 1, 'Attack', 'common', { dmg: 4, hits: 2, burn: 1 }, { dmg: 5, hits: 2, burn: 2 }, 'Twice struck, twice lit.'),
  C('pyre_heart', 'Pyre Heart', 'ember', 2, 'Power', 'rare', { str: 2, burn: 2 }, { str: 3, burn: 3 }, 'Feed it and it feeds you.'),
  C('immolation', 'Immolation', 'ember', 2, 'Attack', 'rare', { dmg: 14, burn: 4, selfDmg: 3 }, { dmg: 19, burn: 5, selfDmg: 2 }, 'The court applauds the smoke.'),
  C('ash_storm', 'Ash Storm', 'ember', 2, 'Attack', 'uncommon', { dmg: 5, hits: 3 }, { dmg: 7, hits: 3 }, 'Every cinder finds an eye.'),
  C('ember_surge', 'Ember Surge', 'ember', 0, 'Skill', 'uncommon', { energy: 1, exhaust: 1 }, { energy: 2, exhaust: 1 }, 'Borrow heat from tomorrow.'),

  // ---- Tide: draw, flow, tempo ----
  C('rip_current', 'Rip Current', 'tide', 1, 'Attack', 'common', { dmg: 5, draw: 1 }, { dmg: 8, draw: 1 }, 'It pulls the next idea in.'),
  C('deep_breath', 'Deep Breath', 'tide', 1, 'Skill', 'common', { draw: 2 }, { draw: 3 }, 'The tide always returns.'),
  C('undertow', 'Undertow', 'tide', 1, 'Attack', 'uncommon', { dmg: 8, weak: 1 }, { dmg: 11, weak: 2 }, 'Strength leaves quietly.'),
  C('moonlit_pool', 'Moonlit Pool', 'tide', 1, 'Skill', 'uncommon', { block: 4, draw: 2 }, { block: 7, draw: 2 }, 'Still water, clear plans.'),
  C('tidal_wave', 'Tidal Wave', 'tide', 2, 'Attack', 'rare', { dmg: 12, draw: 2 }, { dmg: 16, draw: 3 }, 'The whole sea, briefly.'),
  C('second_wind', 'Second Wind', 'tide', 0, 'Skill', 'rare', { energy: 1, draw: 1, exhaust: 1 }, { energy: 1, draw: 2, exhaust: 1 }, 'Breathe in. Begin again.'),
  C('salt_veil', 'Salt Veil', 'tide', 1, 'Skill', 'common', { block: 7, regen: 1 }, { block: 10, regen: 2 }, 'The sea mends what it wets.'),

  // ---- Thorn: Block, Thorns, patience ----
  C('briar_wall', 'Briar Wall', 'thorn', 1, 'Skill', 'common', { block: 8 }, { block: 12 }, 'Hedges have opinions.'),
  C('thorn_coat', 'Thorn Coat', 'thorn', 1, 'Power', 'uncommon', { thorns: 3 }, { thorns: 5 }, 'Hug at your own risk.'),
  C('root_snare', 'Root Snare', 'thorn', 1, 'Attack', 'common', { dmg: 5, vuln: 1 }, { dmg: 7, vuln: 2 }, 'Held still, hit harder.'),
  C('verdant_ward', 'Verdant Ward', 'thorn', 2, 'Skill', 'uncommon', { block: 11, regen: 2 }, { block: 15, regen: 3 }, 'Grow over the wound.'),
  C('bramble_strike', 'Bramble Strike', 'thorn', 1, 'Attack', 'common', { dmg: 6, block: 4 }, { dmg: 9, block: 6 }, 'Attack and hedge in one motion.'),
  C('ironbark', 'Ironbark', 'thorn', 2, 'Power', 'rare', { plated: 3 }, { plated: 5 }, 'Old trees do not flinch.'),
  C('thorn_volley', 'Thorn Volley', 'thorn', 1, 'Attack', 'uncommon', { dmg: 3, hits: 3 }, { dmg: 4, hits: 3 }, 'A handful of arguments.'),
  C('patient_grove', 'Patient Grove', 'thorn', 1, 'Skill', 'rare', { block: 6, retainBlock: 1 }, { block: 10, retainBlock: 1 }, 'What the grove holds, it keeps.'),

  // ---- Star: Weak, Vulnerable, Strength, tricks ----
  C('starfall', 'Starfall', 'star', 2, 'Attack', 'rare', { dmg: 16, vuln: 1 }, { dmg: 21, vuln: 2 }, 'The sky keeps receipts.'),
  C('dim_the_lights', 'Dim the Lights', 'star', 1, 'Skill', 'common', { weak: 2 }, { weak: 3 }, 'Even duelists squint.'),
  C('expose', 'Expose', 'star', 1, 'Skill', 'common', { vuln: 2 }, { vuln: 3 }, 'There. That seam in the armour.'),
  C('astral_blade', 'Astral Blade', 'star', 1, 'Attack', 'uncommon', { dmg: 9, foeBlockDown: 99 }, { dmg: 13, foeBlockDown: 99 }, 'It cuts the shield first.'),
  C('comet_dance', 'Comet Dance', 'star', 1, 'Attack', 'uncommon', { dmg: 4, hits: 2, draw: 1 }, { dmg: 6, hits: 2, draw: 1 }, 'Two passes, one orbit.'),
  C('night_court', 'Night Court', 'star', 1, 'Power', 'rare', { str: 2 }, { str: 3 }, 'The verdict is strength.'),
  C('lucky_star', 'Lucky Star', 'star', 0, 'Skill', 'uncommon', { gold: 12, draw: 1, exhaust: 1 }, { gold: 20, draw: 1, exhaust: 1 }, 'Fortune favours the dealt-in.'),
  C('oracle_gambit', 'Oracle Gambit', 'star', 0, 'Skill', 'rare', { draw: 3, selfDmg: 2, exhaust: 1 }, { draw: 4, selfDmg: 1, exhaust: 1 }, 'See everything. Pay a little.'),
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const STARTER_DECK = ['strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'ember_poke', 'ember_poke', 'tide_step'];

// Human-readable rules text derived from fx, so print and play always agree.
export function cardText(card, forged) {
  const fx = forged ? { ...card.fx, ...card.up } : card.fx;
  const parts = [];
  if (fx.foeBlockDown) parts.push('Remove all enemy Block.');
  if (fx.dmg) parts.push(`Deal ${fx.dmg} damage${fx.hits > 1 ? ` ${fx.hits} times` : ''}.`);
  if (fx.block) parts.push(`Gain ${fx.block} Block.`);
  if (fx.burn) parts.push(`Apply ${fx.burn} Burn.`);
  if (fx.weak) parts.push(`Apply ${fx.weak} Weak.`);
  if (fx.vuln) parts.push(`Apply ${fx.vuln} Vulnerable.`);
  if (fx.str) parts.push(`Gain ${fx.str} Strength.`);
  if (fx.thorns) parts.push(`Gain ${fx.thorns} Thorns.`);
  if (fx.plated) parts.push(`Gain ${fx.plated} Plated.`);
  if (fx.regen) parts.push(`Gain ${fx.regen} Regen.`);
  if (fx.retainBlock) parts.push('Your Block is not removed next turn.');
  if (fx.draw) parts.push(`Draw ${fx.draw} card${fx.draw > 1 ? 's' : ''}.`);
  if (fx.energy) parts.push(`Gain ${fx.energy} Energy.`);
  if (fx.heal) parts.push(`Heal ${fx.heal} HP.`);
  if (fx.gold) parts.push(`Gain ${fx.gold} gold.`);
  if (fx.selfDmg) parts.push(`Lose ${fx.selfDmg} HP.`);
  if (fx.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

// Duelists. `moves` is the intent pattern: the foe cycles through it (with a
// little seeded shuffle of the starting offset), and the next move is always
// shown face-up with exact numbers before you commit a single card.
const F = (id, name, title, hp, hue, kind, moves, quote) => ({ id, name, title, hp, hue, kind, moves, quote });
const atk = (name, dmg, hits = 1) => ({ name, kind: 'attack', dmg, hits });
const grd = (name, block) => ({ name, kind: 'guard', block });
const buf = (name, str) => ({ name, kind: 'buff', str });
const hex = (name, weak, vuln = 0) => ({ name, kind: 'hex', weak, vuln });
const brn = (name, burn) => ({ name, kind: 'burn', burn });

export const FOES = [
  F('imp', 'Cinder Imp', 'Gatehouse Pest', 34, 18, 'imp',
    [atk('Scratch', 5), atk('Ember Spit', 4, 2), brn('Kindle', 2), atk('Scratch', 6)],
    '“Mind the sparks, challenger.”'),
  F('squire', 'Ashen Squire', 'Loyal to a Fault', 42, 36, 'squire',
    [atk('Practice Cut', 7), grd('Raise Shield', 8), atk('Lunge', 9), atk('Practice Cut', 7)],
    '“The Sovereign is watching. Probably.”'),
  F('moth', 'Lantern Moth', 'Drawn to Bright Hands', 38, 48, 'moth',
    [atk('Wing Buffet', 4, 2), hex('Dust Veil', 1), atk('Dive', 10), brn('Lamp Oil', 3)],
    'It only wants your light. All of it.'),
  F('golem', 'Kiln Golem', 'Fired, Not Born', 58, 8, 'golem',
    [grd('Harden', 12), atk('Kiln Slam', 12), atk('Crushing Grasp', 8), buf('Stoke the Kiln', 2)],
    'It was a pot once. It remembers.'),
  F('witch', 'Cinder Witch', 'Keeper of Small Fires', 46, 280, 'witch',
    [brn('Hex of Embers', 3), atk('Ash Bolt', 8), hex('Wither', 2), atk('Cinder Rain', 5, 2)],
    '“Every fire owes me a favour.”'),
  F('duelist', 'Thorn Duelist', 'Unbeaten in the Hedge', 52, 110, 'duelist',
    [atk('Rapier Flick', 6, 2), grd('Briar Parry', 10), atk('Thorn Riposte', 11), hex('Feint', 0, 1)],
    '“En garde. Mind the thorns.”'),
  F('oracle', 'Star Oracle', 'She Has Seen This Duel', 50, 262, 'oracle',
    [hex('Foretold Weakness', 2), atk('Comet Shard', 11), buf('Align the Stars', 2), atk('Star Lance', 13)],
    '“You lose in the third telling.”'),
  F('warden', 'Ember Warden', 'Last Door of the Court', 66, 22, 'warden',
    [atk('Warden’s Toll', 12), grd('Gate of Ash', 14), atk('Brand', 7, 2), buf('Fan the Coals', 2), atk('Executioner’s Arc', 15)],
    '“None pass unburned.”'),
  F('sovereign', 'The Ember Sovereign', 'Ruler of the Ashen Court', 96, 0, 'sovereign',
    [atk('Decree of Flame', 13), brn('Crown of Cinders', 4), atk('Sovereign’s Wrath', 8, 2), grd('Throne of Ash', 16), buf('The Court Burns Brighter', 2), atk('Final Edict', 18)],
    '“Kneel, or be kindling.”'),
];

// Relics: passive run-long perks, mostly from elites and the merchant.
export const RELICS = [
  { id: 'ember_crown', name: 'Ember Crown', icon: 'crown', text: 'Start each duel with 1 Strength.', hook: { str: 1 } },
  { id: 'tide_pearl', name: 'Tide Pearl', icon: 'wave', text: 'Draw 1 extra card on your first turn.', hook: { firstDraw: 1 } },
  { id: 'briar_heart', name: 'Briar Heart', icon: 'leaf', text: 'Start each duel with 2 Thorns.', hook: { thorns: 2 } },
  { id: 'ashen_aegis', name: 'Ashen Aegis', icon: 'shield', text: 'Start each duel with 8 Block.', hook: { block: 8 } },
  { id: 'phoenix_feather', name: 'Phoenix Feather', icon: 'flame', text: 'Heal 6 HP after every victory.', hook: { healAfter: 6 } },
  { id: 'gilded_deck', name: 'Gilded Deck', icon: 'star', text: 'Victories pay 12 extra gold.', hook: { goldBonus: 12 } },
  { id: 'kindled_lantern', name: 'Kindled Lantern', icon: 'flame', text: 'Foes start each duel with 3 Burn.', hook: { foeBurn: 3 } },
  { id: 'star_charm', name: 'Star Charm', icon: 'star', text: 'Gain 1 Energy on your first turn.', hook: { firstEnergy: 1 } },
  { id: 'iron_root', name: 'Iron Root', icon: 'leaf', text: 'Raise max HP by 10 (and heal 10).', hook: { maxHp: 10 } },
  { id: 'court_seal', name: 'Court Seal', icon: 'crown', text: 'Merchant prices are 25% lower.', hook: { discount: 0.25 } },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const NODE_INFO = {
  duel:    { name: 'Duel',        blurb: 'Face a courtier. Win gold and draft a card.', icon: 'swords' },
  elite:   { name: 'Elite Duel',  blurb: 'A harder foe (+32% HP, +2 damage). Drops a relic.', icon: 'crown' },
  merchant:{ name: 'Merchant',    blurb: 'Buy cards, a relic or a tonic. Forge or burn a card.', icon: 'coin' },
  rest:    { name: 'Ember Rest',  blurb: 'Heal 40% of max HP, or forge a card (+).', icon: 'flame' },
  boss:    { name: 'The Throne',  blurb: 'The Ember Sovereign awaits. End the court.', icon: 'crown' },
};
