# world-sim

A pocket-sized god game in the browser. You look down on a tiny 3D island full of hapless little
islanders, and you can pick them up and fling them across the sky. They scream, splash, see stars
and learn to be afraid of you.

Think Pocket God: dark slapstick, no gore.

## Playing

- **Look around:** drag on empty space to orbit the island, scroll or pinch to zoom.
- **Smite:** grab an islander, flick, let go. Hard landings leave them dazed; water sends them
  swimming for shore; anything flung off the world respawns.
- **Fear:** every throw scares an islander a little more. Scared ones flee your hand on sight.
- **Time:** pause, or run the world at 1×, 2× or 4×.
- **Weather:** skies drift from clear to rain to thunderstorm and back. Lightning throws any
  islander caught near a strike. The weather button cycles clear → rain → storm on demand. Tap
  once to hear the thunder.

Works with a mouse on desktop and with touch on phones.

## Running it

Needs Node 22 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

Add `?debug` to the URL for an FPS meter and `window.__sim` in the console; add `?seed=42` to grow
a different island.

| Command             | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run lint`      | ESLint                                              |
| `npm run format`    | Prettier check                                      |
| `npm run typecheck` | TypeScript                                          |
| `npm test`          | Vitest unit tests for the simulation                |
| `npm run build`     | Production build into `dist/`                       |
| `npm run test:e2e`  | Playwright smoke test (desktop and phone, Chromium) |

Before the first `test:e2e`, install the browser with `npx playwright install chromium`.

## How it's built

- **`src/sim/`** is the game world: terrain, [Rapier](https://rapier.rs) physics and creature
  brains, stepped on a fixed 60 Hz timestep. It has no React or Three.js imports and runs headless
  in tests. All randomness comes from a seeded generator, so the same seed gives the same island
  and the same behaviour.
- **`src/render/`** draws the sim with [React Three Fiber](https://r3f.docs.pmnd.rs): low-poly,
  flat-shaded, no external models. It reads a snapshot of the sim each frame and sends player
  input (grab, move, release) back to it.
- **`src/ui/`** is the HUD, plain DOM over the canvas.

## Roadmap

1. **A 3D island you can touch** (this release): island, ocean, islanders, grab and fling, fear,
   time controls, rain and thunderstorms.
2. **A living island:** plants, food, hunger, day and night.
3. **God powers:** lightning, meteors, floods.
4. **Islander society:** memory, families, and worship (or revenge).
