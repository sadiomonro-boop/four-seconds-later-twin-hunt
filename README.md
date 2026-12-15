# four-seconds-later-twin-hunt

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/sadiomonro-boop/four-seconds-later-twin-hunt/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/sadiomonro-boop/four-seconds-later-twin-hunt/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Four Seconds Later** — a twin-panel spot-the-difference hunt. Every scene is the
same place at two moments, `t` and `t + 4s`: a lantern went dark, a bird turned
around, a jar gained a mark. Click either panel where time changed something
before the clock runs out.

## Run it

```sh
# play in a browser (any static server works, fully offline)
python3 -m http.server 8080 --directory game
# then open http://localhost:8080

# or hand it in the make.fun way
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **Click either panel** on a difference. Bright rings mirror on both panels and
  the big counter ticks down: "4 of 7 found · 3 remain".
- **Move the mouse** for the linked loupe — one ×2.3 magnifier shown in both
  panels at once, so tiny property-only changes stay fair.
- **Hold Space** to blink the `t` slice over the `t + 4s` panel.
- **Arrow keys / WASD + Enter** hunt by keyboard; **H** fires a sonar hint that
  sweeps a quadrant (never pinpoints) for 8 seconds of clock; **R** restarts.
- A wrong click costs **5 seconds** and breaks your streak. Streaks pay bonus
  points, and clearing a scene banks 10 points per second left.

## Features

- **Six procedural scenes** — Night Market, Harbour at Dusk, The Greenhouse,
  Mountain Village, Bakery at Dawn, The Observatory — each painted by the same
  canvas pipeline for both panels, so only the planted changes differ.
- **Explicit difference grammar**: T1 add/remove, T2 same-silhouette swap
  (colour, flip, lit/unlit, kind), T3 property-only (dot count, shift, shrink,
  tilt). The challenge chip shows the exact mix before you hunt.
- **Rising difficulty**: 7 → 12 differences, T3-heavy mixes and a shorter clock
  scene by scene, with 1–3 stars per clear (time, accuracy, hints).
- **Seeded replay**: every seed grows the same scene and differences. The daily
  seed is shared by everyone; "New seed" rolls a fresh hunt to share.
- **Feel**: ring-pop with particle bursts, procedural WebAudio chimes that rise
  with your streak, wrong-click shake, a countdown bar that reddens, and a
  "what changed" toast naming each find.
- No network, no assets, no libraries — plain files under `game/`.

| Key | Action |
| --- | --- |
| Mouse move | Linked loupe in both panels |
| Click | Mark a difference (either panel) |
| Hold Space | Blink `t` over the `t + 4s` panel |
| Arrows / WASD + Enter | Keyboard hunt |
| H | Sonar quadrant hint (−8s) |
| R | Restart scene (same seed) |
| Esc | Scene select |

## Source layout

- `game/src/seeded-rng.js` — deterministic seeds and daily-seed replay
- `game/src/scene-painters.js` — six procedural worlds and anchor objects
- `game/src/difference-injector.js` — T1/T2/T3 tiers, fair planting, hit-testing
- `game/src/twin-renderer.js` — twin panels, mirrored rings, loupe, sonar sweep
- `game/src/hud-and-screens.js` — counter, clock, scene wall, complete card
- `game/src/game-loop.js` — state, timer, scoring, input, sound, demo frames

Deterministic demo frames used for the screenshots: `?demo=cover`,
`?demo=harbour`, `?demo=complete`, `?demo=select` (see `shots.json`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
