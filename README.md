[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/sunaryaloji-ux/upfall-quarry/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/sunaryaloji-ux/upfall-quarry/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

# Upfall Quarry

A 2D canvas voxel sandbox built for make.fun's *Make Minecraft (with a twist!)* bounty. You dig a ragged
floor island and a ceiling island hanging above it, and every twenty seconds gravity turns over: the
digger falls *up* onto the ceiling, loose sand and gravel rain the other way, and mining, building and
exploring keep working in both orientations. A rare deep ore, the Flip Shard, lets you turn gravity over
early.

**The goal:** dig out all six gems, from common Quartz to the rare Void Opal (deeper means rarer, and the
ceiling island hides its own three), then place the Beacon Core on whichever island you like. Falling out
of the world — off either end, in either direction — costs a heart, and three hearts end the run.

**Controls**

| Input | What it does |
| --- | --- |
| `A` / `D` or arrows | walk the island you are standing on |
| `Space` | jump, against whichever way is down |
| Left click | mine the aimed block |
| Right click | build the selected block (what you build stays anchored) |
| `1` – `4` | pick dirt, stone, sand or gravel |
| `5` | the Beacon Core, once all six gems are yours |
| `F` | spend a Flip Shard to flip gravity early |
| `P` / `Esc` | pause |

**Run it**

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

**Hand it in**

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.
