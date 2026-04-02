# Trollbox Panic

Cute-chaotic endless troll platformer scaffold for a web-first Three.js + SpacetimeDB game.

## Stack

- Vanilla JavaScript modules
- Three.js runtime module for local scaffold work
- Bun for local scripts
- Vite as the local static dev server
- SpacetimeDB TypeScript module scaffold for leaderboard + ghost presence

## Project Layout

- `index.html`: game shell and HUD
- `src/main.js`: playable endless scaffold and mock/live ghost bridge
- `src/spacetime.js`: optional client bridge to generated SpacetimeDB bindings
- `spacetimedb/`: TypeScript server module scaffold
- `docs/`: game plan, technical decisions, and implementation roadmap

## Quick Start

1. Install frontend tooling:

   ```bash
   bun install
   ```

2. Start the local game scaffold:

   ```bash
   bun run dev
   ```

3. Open the local Vite URL.

## Controls

- `A` / `Left Arrow`: move left
- `D` / `Right Arrow`: move right
- `Space` / `W` / `Up Arrow`: jump
- `R`: force restart the current run

## SpacetimeDB Integration Plan

The game is playable without the backend.

To wire live leaderboard + ghosts later:

1. Create or run the SpacetimeDB module inside `spacetimedb/`.
2. Generate client bindings into `src/generated/module_bindings`.
3. Copy `.env.example` to `.env` and fill the Spacetime host/database values.
4. Reload the frontend. The bridge will try to connect automatically.

## Notes

- The current scaffold keeps gameplay fully local.
- If SpacetimeDB is unavailable, the game falls back to mock translucent ghosts.
- The design target is endless shared world, global leaderboard, and nearby ghost presence only.
- The current scaffold uses an installed `three` package so the local build can run cleanly. The jam ship target can still move back to CDN delivery later if desired.
