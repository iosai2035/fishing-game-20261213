# fishing-game-20261213

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/iosai2035/fishing-game-20261213/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/iosai2035/fishing-game-20261213/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lantern Cove** — a complete fishing game in one static page. Cast from a
lantern-lit dock at dawn, ignore the false nibbles, strike when the bobber
plunges, then fight the fish on a hybrid tension-and-stamina reel: hold to
gain line while tension climbs through green, yellow and red; ease off
during surges or the line snaps; keep too much slack and the hook shakes
free. Twelve species (one legendary) with distinct shapes, colours,
behaviour and rarity shaped by spot, cast depth and time of day; two spots
(the calm dock and the unlockable deep jetty); a tackle shop (rod, line and
lure upgrades); a collection log with counts and personal bests; a day
tally of catches and coins; synthesized WebAudio sound with no assets;
keyboard, mouse and touch parity; progress saved in localStorage. The cove
itself runs dawn → noon → dusk → lantern-lit night as you fish.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in a browser — it needs no network and
no build step. To produce the make.fun hand-in bundle:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

1. **Cast** — hold SPACE / mouse / touch to charge, release to cast.
   Farther casts reach deeper, rarer fish.
2. **Wait** — shallow nibbles are false alarms; striking at one scares the
   fish. Wait for the bobber to plunge and the **!** to flash.
3. **Bite** — press fast to set the hook (easy fish and better rods give
   you a longer window).
4. **Reel** — hold to reel in, release to ease tension. Surges spike the
   gauge; sustained overload snaps the line, slack lets it escape.
5. **Spend** — coins buy rod / line / lure upgrades and unlock the deep
   jetty. `L` log, `B` shop, `1`/`2` spots, `M` mute, `P` pause, `?` help.

Deterministic screenshot scenes: `?shot=cast|reel|catch|log&seed=7`.

Species run from the Reed Minnow and Sun Perch in the shallows through
Copper Trout, Lantern Bass, Ember Koi and Glass Pike to the epic Moon Moth
Fish and the legendary Lantern Leviathan, which only shows deep, late and
to a good lure. Each fights differently — darting, sinking, surging or
steady — and the log keeps your count and best size for every one.

## Layout

- `game/index.html` + `game/src/*.js` — the game (data, state, audio,
  render, input, shots, main modules; plain ES modules, no dependencies)
- `main.ts` — copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — local static server; `shots.json` — screenshot manifest
- `screenshots/` — four 1280×720 renders of the real game

---

<sub>Entered on [make.fun](https://make.fun/?ref=57z043hx&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
