# SpacetimeDB Scaffold

This directory contains the first-pass TypeScript module scaffold for the game's social layer.

## Scope

This module is intended to power:

- leaderboard submissions
- player profile and cosmetic loadout
- nearby ghost presence

It is not intended to own gameplay movement or platform collisions.

## Suggested Local Workflow

1. Install the SpacetimeDB CLI.
2. Run the module locally from this directory.
3. Generate client bindings into the frontend.

Example commands:

```bash
spacetime init --lang typescript trollbox-panic
spacetime generate --lang typescript --out-dir ../src/generated/module_bindings --module-path .
```

## Planned Tables

- `playerProfile`
- `playerPresence`
- `runResult`
- `leaderboardEntry`

## Planned Reducers

- `setDisplayName`
- `setLoadout`
- `updatePresence`
- `submitRun`

## Planned Query Strategy

- subscribe to leaderboard globally
- subscribe to nearby presence by segment window
- use indexed segment fields so clients do not watch every connected player
