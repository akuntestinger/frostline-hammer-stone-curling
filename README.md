# FROSTLINE — Hammer Stone

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/akuntestinger/frostline-hammer-stone-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/akuntestinger/frostline-hammer-stone-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**A northlight curling duel.** Under an aurora night sky, EMBERFOX
(vermillion) faces NORTHLIGHT (teal) on a top-down sheet: hack on the
left, a big four-ring house on the right, a live house-cam inset and a
sport scoreboard rail showing end, hammer, per-end grid and stones left.

This is a complete curling game, not a demo:

- **Real ends and hammer.** 8 stones per team per end, alternating
  throws, the team without hammer throws first and the hammer throws
  last. Only the team closest to the button scores, one point per stone
  closer than the opponent's best. The hammer passes to the team that
  did not score; a blank end keeps it. Matches run 4, 8 or 10 ends,
  and a tie goes to an extra end.
- **Believable stone physics.** Ice friction, a curl that runs straight
  at speed and bends harder as the stone dies, elastic stone-on-stone
  collisions at a fixed substep (take-outs, raises and ricochets all
  emerge from the physics), hog-line removal and out-of-play stones.
- **Sweeping that bends the line.** Hold to sweep and wiggle the brush
  for rhythm: hard sweeping cuts friction (the stone travels farther)
  and holds off the curl, with a stamina meter and a frost ribbon left
  on the ice behind the brushes.
- **An AI skip that plans.** For every turn it generates draw, guard
  and take-out candidates at several weights and both turns, simulates
  each with the real physics, scores the resulting position, and plays
  the best — difficulty is execution error, not stupidity. Club and Pro
  levels, plus 2-player hotseat.
- **Planning tools.** A fading predicted arc while aiming, a ghost of
  your previous shot's line, instant replay of the last shot (`R`), a
  ×2 house camera (`C`), and a quick scenario that drops you into a
  hammer last-stone end.
- **Procedural everything.** Aurora rink, pebbled ice, granite stones
  and WebAudio granite clicks / brush hiss / scoring chimes are all
  generated in code. No libraries, no fonts, no network requests: the
  static files in `game/` run offline in a desktop browser.

## How to play

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Aim | Move over the sheet | `A` / `D` or `←` / `→` |
| Weight (guard / draw / take-out) | Wheel, or drag the meter | `W` / `S` or `↑` / `↓` |
| Curl | — | `Q` in-turn · `E` out-turn |
| Deliver | DELIVER button | `SPACE` or `Enter` |
| Sweep | Hold mouse, wiggle the brush | Hold `SPACE`, tap `←` / `→` |
| Replay last shot | — | `R` |
| House camera zoom | — | `C` |
| Pause / mute / help | — | `P` / `M` / `H` |

Aim wide of the button and let the curl bring the stone back. Draw
weight stops in the house, guard weight stops in front of it, take-out
weight removes an opponent's stone — and if your stone is dying short
or curling away, sweep: it will run farther and straighter.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. `main.ts`
(Node 22) is the make.fun hand-in program: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes the
dossier with the vendored library in `vendor/`.

## Source layout

One file, one job, so the outline reads like the game:

- `game/js/config.js` — sheet, house, teams, physics constants
- `game/js/physics.js` — `applyCurl`, `sweepEffect`, `resolveStoneCollision`, `simulateShot`
- `game/js/rules.js` — `scoreEnd`, `nextHammer`, hog line, house test
- `game/js/match-state.js` — match/end state, delivery, end scoring flow
- `game/js/ai-skip.js` — `evaluatePosition`, `chooseAiShotBySimulation`
- `game/js/render-sheet.js` — ice, house, stones, sweepers, brush trail, aim arc
- `game/js/render-hud.js` — scoreboard, end grid, meters, house cam, menus
- `game/js/input.js` — mouse/keyboard, sweep rhythm quality
- `game/js/audio.js` — procedural WebAudio
- `game/js/demo-states.js` — quick scenario and screenshot states
- `game/js/main.js` — loop, screen flow, replay, house camera

Simplification, stated plainly: the free-guard-zone rule is not
modelled — guards can be taken out from the first stone. Everything
else (hammer, blank ends, hog line, extra end) follows the real game.

MIT licensed. Built for the make.fun bounty linked in the badges above.
