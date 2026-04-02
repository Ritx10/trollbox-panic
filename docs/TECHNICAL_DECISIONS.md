# Technical Decisions

## Summary

This file captures the technical choices made for the first implementation pass.

## 1. Runtime Stack

- Use vanilla JavaScript modules for the client.
- Use Three.js from CDN import maps for instant browser startup and minimal asset overhead.
- Use Vite only as a development and static build tool.
- Use Bun for local scripts in the repository.

## 2. Camera

- Use an orthographic camera.
- Reason: platforming reads more clearly, collision feels more honest, and 2.5D art can still layer depth with Z offsets.

## 3. World Generation

- Endless world is deterministic by `segmentIndex + worldVersion`.
- There is no per-run seed feature.
- Reason: all players must see the same world layout for meaningful ghost playback and leaderboard fairness.

## 4. Procedural Safety

- Build segments from curated generation rules, not free-form noise.
- Guarantee at least one traversable route through every segment.
- Keep triggered trap state local to the player.
- Reason: passability must be reliable and multiplayer state must stay cheap.

## 5. Multiplayer Scope

- Do not build real-time rooms, races, or collision-based multiplayer.
- Build only leaderboard + nearby named ghosts.
- Reason: this preserves instant play, reduces netcode risk, and still creates a strong social loop.

## 6. Ghost Budget

- Spawn area budget: 4 ghosts max.
- Standard budget: 8 ghosts max.
- Hard ceiling: 12 ghosts max.
- Reason: 50-100 ghosts would overwhelm gameplay and create unnecessary rendering/network load.

## 7. Ghost Authority Model

- Ghosts are visual only.
- They do not trigger or mutate local traps.
- Local player simulation remains fully client-side.
- Reason: avoids shared trap desync and keeps the game responsive if backend updates lag.

## 8. Backend Responsibility

SpacetimeDB handles:

- player profiles
- loadouts
- live player presence
- leaderboard entries
- run submissions

SpacetimeDB does not handle:

- platform collision
- local movement authority
- local trap simulation
- render timing

## 9. Character Representation

- Use a 2.5D modular puppet made of primitive meshes.
- Do not rely on heavy GLTF assets for the first version.
- Reason: faster load, easy recolors, easy customization, and simpler cute-chaotic iteration.

## 10. Monetization Posture

- Keep monetization out of the jam implementation.
- Architect customization so paid cosmetics can be added later without changing core gameplay systems.
- Reason: monetization adds product and legal scope that does not help the jam build ship.

## 11. Persistence

- Local best score: `localStorage`
- Optional display name cache: `localStorage`
- Social/global state: SpacetimeDB

## 12. Failure Strategy

- If SpacetimeDB is down or unconfigured, the game still runs.
- The client falls back to local-only mode with mock ghosts or no live ghosts.
- Reason: the first frame must never depend on backend availability.
