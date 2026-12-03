# Copilot Instructions

## Project shape

This is a static HTML5 Canvas Asteroids clone. It has no package manifest, framework, bundler, or runtime dependencies.

- `index.html` is the entry page: it creates the 800x600 canvas and loads `game.js`.
- `game.js` contains the complete game implementation, including input, entity classes, state, collision detection, rendering, and the animation loop.
- `favicon.svg` is the browser favicon.
- `README.md` documents the game controls and contains the local run instruction.

## Running and validation

There is no build step.

Run the game by opening `index.html` directly, or serve the repository from a local HTTP server:

```powershell
npx serve .
```

Then open `http://localhost:3000`.

There is no automated test suite or lint configuration. Use browser-based manual verification of the main gameplay states: ship movement and shooting, asteroid splitting, ship/asteroid collision and life loss, level completion, and game-over restart. There is no single-test command to document.

## Architecture and runtime model

The application initializes once in `game.js`:

1. `initGame()` creates the ship and starting asteroid set and resets score, lives, level, and game state.
2. `requestAnimationFrame(loop)` drives the fixed-coordinate game.
3. `loop(ts)` clamps frame delta time to 0.05 seconds, calls `update(dt)`, then `draw()`.

The main state is `'playing'`, `'dead'`, or `'gameover'`. During `dead`, the ship remains absent while particles and asteroids continue updating; `reset()` starts the next life. In `gameover`, only particle updates and the Space restart path are active.

The core entity types are classes in `game.js`: `Bullet`, `Asteroid`, `Ship`, and `Particle`. Live entities are held in module-level arrays and filtered by a `dead` flag. Asteroids use sizes `3`, `2`, and `1` for large, medium, and small; `split()` only produces smaller asteroids when the size is greater than `1`.

All entity movement uses the fixed `W = 800` and `H = 600` coordinates. Use `wrap(v, max)` for screen-edge wrapping rather than introducing viewport-relative coordinates.

## Repository conventions

- Keep the app dependency-free and implement changes in the existing vanilla JavaScript/Canvas structure.
- Preserve `strict`-mode and ES6 class syntax style used in `game.js`.
- Keep the game loop as the single source of timing: pass clamped delta time to `update(dt)` and avoid independent timers or animation systems.
- Use the existing `keys` and `justPressed` input model. `pressed(code)` consumes an edge-triggered press; use it for one-shot actions such as shooting or restart.
- Store entity state in the existing arrays and remove expired objects by filtering `dead` or TTL-limited entries.
- Use the `RADII`, `SPEEDS`, and `POINTS` tables to keep asteroid size behavior consistent.
- Keep collision and spawning logic separated: collision response belongs in `update(dt)`, asteroid-safe spawning belongs in `spawnAsteroids()`, and visual effects belong in `explode()`/`Particle`.
- Preserve toroidal wrapping for ships, bullets, and asteroids.
- User-facing game text and README content are in Spanish; keep new visible copy consistent unless the requested change explicitly introduces a language change.
