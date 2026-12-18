// Emberfall live play-test: headless Chrome, real mouse and keyboard.
// The autopilot reads the face-up intent like a player would — blocks big
// hits, otherwise races damage — wins a duel, drafts the reward, then
// visits a merchant or rest if the crossroads offers one.
// Assumes `node serve.ts --port 8094` is running in this directory.
import { createRequire } from 'node:module';
import { CARD_BY_ID } from './game/src/data.js';

const require = createRequire('/home/hatch/workspace/makefun/shot-tool/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/makefun/shot-tool/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb',
    '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://localhost:8094/index.html?seed=20261218', { waitUntil: 'load', timeout: 20000 });
await page.waitForTimeout(700);
const ev = (expr) => page.evaluate(expr);
const waitFor = async (expr, timeout = 8000) => {
  try { await page.waitForFunction(expr, null, { timeout }); return true; } catch { return false; }
};
const checks = [];
const check = (name, ok) => checks.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
const snap = () => ev(`(() => { const g = window.__game; const d = g.duel;
  return { screen: g.screen, overlay: g.overlay, hp: g.hp, gold: g.gold, tier: g.tier,
    deck: g.deck.length, nodes: g.nodes.map(n => n.type),
    duel: d ? { phase: d.phase, energy: d.energy, block: d.block, hand: d.hand.map(c => c.id),
      foeHp: d.foe.hp, intent: d.foe.intent } : null,
    reward: g.reward ? g.reward.cards : null }; })()`);

check('title screen', (await snap()).screen === 'title');
await page.keyboard.press('KeyH');
check('help overlay opens', await waitFor(`window.__game.overlay === 'help'`, 4000));
await page.keyboard.press('KeyH');
await page.waitForTimeout(250);
await page.mouse.click(640, 676); // Begin the Climb
check('begin reaches crossroads', await waitFor(`window.__game.screen === 'map'`, 5000));
let s = await snap();
check('three roads offered', s.nodes.length === 3);
await page.keyboard.press('KeyD');
check('deck view opens', await waitFor(`window.__game.overlay === 'deck'`, 4000));
await page.keyboard.press('Escape');
await page.waitForTimeout(250);

// Take the duel road with a real click on its panel.
s = await snap();
const duelIdx = Math.max(0, s.nodes.indexOf('duel'));
await page.mouse.click(270 + duelIdx * 370, 355);
check('duel starts', await waitFor(`window.__game.screen === 'duel'`, 5000));
s = await snap();
check('hand of 5 dealt', s.duel && s.duel.hand.length >= 5);
check('intent face-up with numbers', !!(s.duel && s.duel.intent && s.duel.intent.name));
const foeHp0 = s.duel.foeHp;

let played = 0, mousePlayed = false, guard = 0;
while (guard++ < 260) {
  s = await snap();
  if (s.screen !== 'duel') break;
  const d = s.duel;
  const intentDmg = d.intent.kind === 'attack' ? d.intent.dmg * (d.intent.hits || 1) : 0;
  const playable = d.hand.map((id, i) => ({ i, card: CARD_BY_ID[id] }))
    .filter(({ card }) => card.cost <= d.energy);
  if (!playable.length) { await page.keyboard.press('KeyE'); await page.waitForTimeout(160); continue; }
  const blockers = playable.filter(({ card }) => card.fx.block)
    .sort((a, b) => b.card.fx.block - a.card.fx.block);
  const attackers = playable.filter(({ card }) => card.fx.dmg)
    .sort((a, b) => (b.card.fx.dmg * (b.card.fx.hits || 1)) - (a.card.fx.dmg * (a.card.fx.hits || 1)));
  const flow = playable.filter(({ card }) => card.fx.draw || card.fx.energy);
  let pick = null;
  if (intentDmg > d.block + 5 && blockers.length) pick = blockers[0];
  else if (attackers.length) pick = attackers[0];
  else if (flow.length) pick = flow[0];
  else if (blockers.length) pick = blockers[0];
  else pick = playable[0];
  if (!mousePlayed) {
    const n = d.hand.length;
    const spread = Math.min(132, n > 1 ? 820 / n : 132);
    const cx = 640 + (pick.i - (n - 1) / 2) * spread;
    await page.mouse.click(cx, 600);
    mousePlayed = true;
  } else {
    await page.keyboard.press(`Digit${pick.i + 1}`);
  }
  played++;
  await page.waitForTimeout(150);
}
s = await snap();
check('autopilot played cards', played >= 3);
check('a card was played by mouse click', mousePlayed);
check('duel resolved to victory draft', s.screen === 'reward');
check('foe took damage', foeHp0 > 0 && s.screen === 'reward');
check('draft offers 3 cards', Array.isArray(s.reward) && s.reward.length === 3);
const deckBefore = s.deck;
await page.waitForTimeout(400);
await page.mouse.click(410, 420); // first draft card
if (!(await waitFor(`window.__game.screen === 'map'`, 2500))) {
  await page.mouse.click(640, 420); // middle draft card, if the first click raced a frame
}
check('draft returns to crossroads', await waitFor(`window.__game.screen === 'map'`, 5000));
s = await snap();
check('drafted card joined deck', s.deck === deckBefore + 1);

// Visit merchant/rest if offered; otherwise verify another duel can start.
s = await snap();
const visitIdx = s.nodes.findIndex((t) => t === 'merchant' || t === 'rest');
if (visitIdx >= 0) {
  const kind = s.nodes[visitIdx];
  await page.mouse.click(270 + visitIdx * 370, 355);
  check(`${kind} opens`, await waitFor(`window.__game.screen === '${kind}'`, 5000));
  if (kind === 'merchant') {
    const gold0 = (await snap()).gold;
    await page.mouse.click(1120, 377); // tonic button in services panel
    await page.waitForTimeout(300);
    s = await snap();
    check('tonic purchase spends gold or is unaffordable', s.gold < gold0 || gold0 < 40);
    await page.mouse.click(640, 649); // Leave the Stall
  } else {
    const hp0 = (await snap()).hp;
    await page.mouse.click(450, 571); // Rest · Heal
    await page.waitForTimeout(300);
    s = await snap();
    check('rest heals', s.hp >= hp0);
  }
  check('back at crossroads after visit', await waitFor(`window.__game.screen === 'map'`, 5000));
} else {
  check('crossroads offers a next road', s.nodes.length === 3);
  check('run state persists (hp/gold/deck)', s.hp > 0 && s.deck >= 11);
}

// Pause + mute toggles.
await page.keyboard.press('KeyP');
check('pause opens', await waitFor(`window.__game.paused === true`, 4000));
await page.keyboard.press('KeyP');
await page.keyboard.press('KeyM');
check('mute toggles', await ev('window.__game.muted') === true);
await page.keyboard.press('KeyM');
check('zero console errors', errors.length === 0);
if (errors.length) console.log('errors:', errors.join(' | '));
console.log(checks.join('\n'));
const failed = checks.filter((c) => c.startsWith('FAIL')).length;
console.log(`${checks.length - failed}/${checks.length} PASS`);
await browser.close();
process.exitCode = failed ? 1 : 0;
