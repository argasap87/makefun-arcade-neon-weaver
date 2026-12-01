[![Make the best arcade game competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/argasap87/makefun-arcade-neon-weaver/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/argasap87/makefun-arcade-neon-weaver/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# NEON WEAVER

Weave high-tension laser webs to entrap cosmic specters before they shred your light-core.

**Hook:** Draw a closed laser loop around specters to detonate them — the longer your web, the slower you fly.

## How to play

- **WASD / Arrow keys** — pilot your light-core.
- **Hold mouse button (or hold Space + move)** — draw an elastic energy string behind you.
- **Close a loop** around specters to detonate the web into a scoring nova. Loop size and enemy count set the points; chained detonations build a combo multiplier.
- **Longer active string drags down your core's top speed** — risk vs reward on every weave.
- **Lives:** 3 light-cores, shown top-left. **Score** top-centre, **wave** top-right, combo meter under the score.

## Enemies & waves

- **Wave 1:** Drifters — wandering spiky specters.
- **Wave 2+:** Thread-Seekers — hunt you and chew through your active laser lines.
- **Wave 3+:** Phase-Ghosts — need a **double-wrapped** loop to detonate.
- **Wave 4+:** Gravity pockets bend your drawn paths and your core.
- Clearing a wave pays a bonus and starts a short breather before the next wave.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Fly |
| Mouse hold / Space | Weave laser string |
| P | Pause |
| M | Mute |
| R / Space | Restart after game over |

Sound is synthesized live with WebAudio oscillators (detonation zap, wave-clear chime, damage thud) — no audio assets, no network. A screen-reader status line (`aria-live`) announces score, wave and game over.

## How to run

No build step, no network requests, plays offline in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static file server. Deterministic screenshot scenes are available at `game/?shot=start|play|weave|end&seed=1`.

## Files

- `game/index.html` + `game/src/{config,random,input,world,render,shots,main}.js` — the whole game, written from scratch.
- `screenshots/` — 1-cover.jpg (play), 2-start.jpg (title), 3-weave.jpg (detonation), 4-end.jpg (game over), all 1280×720.
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts` — make.fun kit files.
