# Echo Atlas: Twin Postcards

[![make.fun competition](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/competitions/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/jarvis-yim/spotdiff-game-20261216/rank.svg)](https://make.fun/competitions/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/jarvis-yim/spotdiff-game-20261216/reward.svg)](https://make.fun/competitions/best-spot-the-difference-game-20261216-0400)

A spot-the-difference campaign game built for the
[make.fun](https://make.fun) "Make the best spot the difference game" bounty.

Seven illustrated postcards — Harbor Dawn, Alpine Village, Desert Oasis,
Neon Night Market, Coral Reef, Autumn Observatory and Spring Orchard — each
echoed with small drifts. Spot every difference before time runs out.

## How to play

- Click or tap each difference on **either** postcard.
- Differences can be a colour change, a pattern change, a size change, a
  flip, a rotation, a move, something missing, or something extra.
- Correct marks score +100 (more on a streak and on harder modes).
  Wrong marks cost 50 points, 5 seconds and a life.
- Hints (`H`) pulse around one remaining difference for 75 points.
- Clearing a postcard earns a time bonus; a flawless clear earns +300.
- Finish all 7 postcards to earn your final grade (S/A/B/C/D).

## Features

- 7 procedurally painted themed scenes (Canvas 2D, zero image assets,
  fully static and offline — no network requests)
- Both panels render from one scene-object list; the twin applies recorded
  mutations, so panels differ only at real differences
- 3 difficulty modes with rising difference counts and shrinking timers
- Score, streaks, lives, hints, wrong-click penalties, time + flawless bonuses
- Title / help / pause overlays, graded results screen
- WebAudio-synthesised sound effects with mute (`M`)
- Keyboard play: arrows move a crosshair, `Enter` marks, `Tab` switches
  postcard, `1/2/3` difficulty, `P` pause, `?` help, `Esc` back
- Touch and pointer support, responsive layout
- Seeded runs (`?seed=anything`), a daily seed, and deterministic generation
- Screenshot deep links: `?shot=title|play|hard|victory`

## Run locally

```sh
node serve.ts          # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

## Layout

- `game/` — the static game (`index.html` + `src/*.js` ES modules)
- `main.ts` — grading entrypoint; copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — tiny local static server
- `shots.json` — screenshot deep links
- `screenshots/` — 1280x720 captures

MIT licensed. See `LICENSE`.
