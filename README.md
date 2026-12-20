# ✦ Aurora Skylanes — 144 Missions · 60 Aircraft · 12 Maps · 6 Modes

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/competitions/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/janiyabautista613/aurora-skylanes-dec20/rank.svg)](https://make.fun/competitions/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/janiyabautista613/aurora-skylanes-dec20/reward.svg)](https://make.fun/competitions/best-flight-game-20261220-1200)

A complete, original flight game that plays offline in desktop Chrome from static
files — no network, no build step, no external assets. Chase or cockpit view over
recognisable terrain, aircraft in frame with lit instruments, gold target rings and
a runway ahead, and altitude / speed / heading on the HUD at all times.

![Title and mission select](screenshots/1-title-missions.jpg)
![Chase view over Aurora Fjord](screenshots/2-flight-aurora.jpg)
![Cockpit view over Neon Coast City](screenshots/3-cockpit-neon.jpg)
![Hangar: 60 aircraft and 36 upgrades](screenshots/4-hangar-fleet.jpg)

## Exact content counts

Every count below is computed from the generated catalogue in `game/src/data.js`
(the title screen shows the same numbers, derived from the same arrays):

| Content | Count |
| --- | --- |
| Missions | **144** (12 maps × 12 missions) |
| Aircraft | **60** (6 classes × 10: Trainer, Tourer, Racer, Seaplane, Cargo, Experimental) |
| Maps / biomes | **12** |
| Modes | **6** |
| Upgrades | **36** (6 systems × 6 tiers) |
| Landmarks | **72** (6 per map) |
| Ring gates across all missions | **1,140** |

## The 12 maps

Aurora Fjord (polar fjord, aurora night) · Ember Canyon (red canyon, sunset) ·
Verdant Archipelago (tropical islands) · Sahara Meridian (dune sea) ·
Alpine Crown (snow peaks) · Monsoon Delta (river delta) · Volcano Rim
(volcanic island, dusk) · Bamboo Highlands (terraced hills) · Crystal Tundra
(frozen tundra) · Neon Coast City (coastal city, neon night) · Savanna Horizon
(open savanna) · Cloudspire Isles (sky islands, violet dawn).

Each map has its own sky, light, water level, terrain amplitude, scenery
(trees, neon towers, rocks), clouds, and a home runway with edge lights and
approach lights.

## The 6 modes

- **Campaign Skylanes** — fly the ring route, then land on the home runway.
- **Ring Rush** — every ring adds 9 seconds; chain rings for combo score.
- **Time Trial** — beat the par/gold clock through the full course.
- **Landing Challenge** — short final; touch down gently in the touchdown zone.
- **Cargo Run** — heavy load, tighter fuel margin, deliver through every gate.
- **Free Flight** — no clock, no fail state; explore the whole map.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and visit
http://localhost:8080). Pick a map, a mission and an aircraft, then press
**FLY** (or Enter). Thread the gold rings in order — the next ring is labelled
with its distance and pointed to by the HUD arrow and nav map — then land
gently on the runway when the brief asks for it. Earn up to 3 stars per mission
to unlock all 60 aircraft, and Sky Coins to buy the 36 hangar upgrades.
Progress saves in `localStorage`; the game also works fully without it.

### Controls (keyboard + mouse)

| Input | Action |
| --- | --- |
| `W` / `S` | Throttle up / down |
| Arrow keys | Pitch and roll (steer) |
| Hold mouse + move | Steer toward the pointer |
| `Q` / `E` | Rudder |
| `G` | Landing gear |
| `F` | Flaps |
| `C` | Chase / cockpit camera |
| `T` | Autopilot (also the menu backdrop demo) |
| `P` / `Esc` | Pause |
| `R` | Restart mission |
| `M` | Mute |
| `H` / `C` on title | Hangar / Codex |
| Mouse click | All menus, mission table, hangar fleet and upgrades |

## Instruments and systems

Lit airspeed and altitude gauges, artificial horizon, compass tape, radar nav
map with runway and rings, throttle/fuel/hull bars, gear/flaps/autopilot
annunciators, stall warning, combo scoring, fuel burn, hull damage from
terrain strikes and belly landings, gentle-touchdown detection, win and loss
states with a full results debrief (score, rings, time vs par/gold, hull,
coins, stars). All sound is synthesized with WebAudio — engine, ring chimes,
touchdown thud, crash and fanfare; there are no audio files.

## Source layout

- `game/index.html` + `game/style.css` — page shell (1280×800 canvas).
- `game/src/data.js` — procedural catalogue: 144 missions, 60 aircraft,
  12 maps, 6 modes, 36 upgrades, 72 landmarks, exact counts.
- `game/src/world.js` — terrain heightfield, ring-course generation, scenery,
  clouds, runway, compass math.
- `game/src/render.js` — chase/cockpit 3D renderer (projected heightfield
  terrain, runway, rings, scenery, clouds, aurora, aircraft) and the HUD.
- `game/src/flight.js` — flight model, objectives, scoring, win/loss rules.
- `game/src/main.js` — title/mission select, hangar, codex, pause, results,
  keyboard + mouse input, progression, screenshot/demo scenes.
- `game/src/audio.js` — synthesized WebAudio sound.
- `main.ts` — Node 22 hand-in: copies `game/` and `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` via
  `vendor/makefun-game.ts` (copied from the kit unchanged).
- `screenshots/` — 4 real Chromium renders of the game.

## Verify locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
node serve.ts                                          # play at localhost:8080
```

MIT licensed — see `LICENSE` (SPDX-License-Identifier: MIT).
