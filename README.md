# Emberfall — The Ashen Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/exrazor01-creator/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/exrazor01-creator/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A roguelike deckbuilding card duel in one static page. Climb eight courts
of the Ashen Court and dethrone the Ember Sovereign. Every foe telegraphs
its next move on a face-up **intent card** with exact numbers, so each hand
is a real decision: block the big hit, race the buff, or let Burn do the
talking. Draft 1 of 3 cards after every victory, take relics from elites,
and choose your road at each crossroads — duel, elite, merchant, ember rest.

- **34 original cards** across four suits told apart by colour *and* shape —
  Ember (flame: Burn), Tide (wave: draw and flow), Thorn (leaf: Block and
  Thorns), Star (star: Weak, Vulnerable, Strength) — each with a forged `+`
  upgrade form. Rules text is generated from the card data, so the printed
  numbers can never drift from what a card actually does.
- **9 duelists** with readable intent patterns and procedural portraits,
  from the Cinder Imp to the 96-HP Ember Sovereign; elites hit harder
  (+32% HP, +2 damage) and drop relics.
- **10 relics**, a merchant (buy cards/relic/tonic, forge or burn a card),
  ember rests (heal 40% or forge), persistent HP and gold across the run.
- **Feel**: fanned hand with hover-lift, damage numbers, ember bursts,
  screen shake, drifting embers, synthesized WebAudio (card snaps, blades,
  burn crackle, a low court drone). All art is procedural canvas — no
  assets, no network, no build step.
- **Controls**: mouse or 1–9 play cards · E end turn · D deck view ·
  H help · M mute · P/Esc pause. Title, crossroads, duel table with both
  hands and the intent card, victory draft, merchant, rest, forge, final
  victory and defeat screens.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

The entry program copies `game/` and `screenshots/` to `/output` and
writes the dossier (`MAKEFUN_OUTPUT_DIR=out node main.ts` locally).
`node playtest.mjs` (with `node serve.ts --port 8094` running) drives the
real game headlessly through a full duel, reward draft, merchant and rest.
`node take-shots.mjs` captures the four screenshots from staged scenes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9taf1vak&utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
