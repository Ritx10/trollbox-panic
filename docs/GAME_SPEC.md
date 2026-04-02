# Trollbox Panic Game Spec

## One-Line Pitch

`Trollbox Panic` is a cute-chaotic endless 2.5D troll platformer where every player runs through the same infinite world, chases score on a global leaderboard, and watches nearby translucent ghosts fail in real time.

## Final Product Decisions

- Genre: endless troll platformer
- Camera: 2.5D side view with orthographic camera
- Player fantasy: mischievous but lovable toy-like runner built from simple 3D parts
- Session loop: run, die, instant restart, improve score, share result
- Multiplayer scope: leaderboard + nearby named ghosts only
- No rooms
- No races
- No direct player collisions
- No login wall before gameplay

## Confirmed Answers

1. Dying ends the run and the restart is immediate.
2. Ghosts show names above their heads.
3. The visual direction is cute-chaotic, not dark or brutalist.

## Core Experience

The player starts instantly, runs into a shared endless world, learns the troll language of the traps, dies quickly, restarts immediately, and keeps going because the next run always feels winnable.

The world should feel social without becoming noisy:

- see nearby ghosts pass hard sections
- see them fail and vanish back to the start
- compare score against a visible high score target
- share a score link or message after a good run

## Game Loop

1. Spawn at world origin.
2. Move right, left, and jump across procedural segments.
3. Avoid troll hazards and disappearing safety cues.
4. Score increases with distance.
5. Death ends the run.
6. Score is submitted locally and optionally to SpacetimeDB.
7. Restart immediately.

## World Model

The level is infinite and shared by all players.

Important rule:

- The world is not regenerated randomly per player.
- The world is generated deterministically from segment index and world version.
- Segment `42` in world version `1` must always be identical for everyone.

This keeps the world coherent for ghosts and leaderboard competition while still feeling endless.

## Procedural Generation Strategy

The world is built from curated chunk logic, not unconstrained randomness.

Each segment contains:

- one or more safe traversable platforms
- optional troll hazard sockets
- optional misleading signage or fake support geometry
- decoration and visual rhythm hooks

Generation rules:

- all segments must remain passable
- early segments teach the language of traps
- later segments remix known tricks more aggressively
- the system should prefer readable unfairness instead of impossible chaos

## Shared World Constraints

To support ghosts, the following must stay deterministic:

- platform positions
- trap placement rules
- fake instruction signs
- difficulty progression by distance

The following can stay local per player:

- triggered trap state
- fake floor collapse timing
- one-shot trap activation state
- death VFX

This keeps netcode simple while preserving the social illusion.

## Ghost System

Ghosts are live, translucent, non-colliding representations of other players in nearby segments.

### Rules

- show names above ghosts
- no collisions with player or world
- no gameplay authority over local trap state
- nearby ghosts only
- hard budget to avoid clutter and performance loss

### Ghost Visibility Budget

- near spawn (`x < 20`): max 4 visible ghosts
- normal play: max 8 visible ghosts
- absolute ceiling: 12 ghosts even if backend returns more

### Ghost Selection Priority

1. same segment as the local player
2. adjacent segments
3. smallest X distance
4. freshest updates
5. stable identity tie-breaker

### Ghost Sync Payload

- `displayName`
- `worldVersion`
- `segmentIndex`
- `x`
- `y`
- `isAlive`
- `animState`
- `loadoutId`
- `updatedAt`

### Network Rate

- state updates at roughly 5 to 8 Hz
- interpolate on client
- use event-style updates for death and restart if desired later

## Leaderboard

Global leaderboard is the main social competitive layer.

The first version should support:

- best global scores
- local best score
- recent run submission
- optional daily or weekly board later

## Scoring

Primary score:

- score equals distance traveled

Secondary values tracked for analytics and future ranking:

- run duration
- deaths total across session
- world version

Because the run ends on death, distance should remain the main ranking signal.

## Player Character

The player is a simple but expressive 2.5D puppet made from modular parts.

Required parts:

- body
- head
- face
- eyes
- feet
- hat or top accessory
- shadow

Required animation feel:

- idle bounce
- blink
- squash on landing
- stretch in air
- lean while moving
- quick pop on death

## Customization

Customization is in scope as a system, not as a monetized launch feature.

Launch-friendly presets:

- body shapes
- face variants
- hats
- color palettes
- trails

Post-jam monetization path:

- premium cosmetics
- cosmetic bundles
- themed hats and effects

The jam build remains free-to-play and instant-play.

## Art Direction

Tone: cute-chaotic.

Keywords:

- toy-like
- playful
- candy neon
- soft but suspicious
- cheerful danger
- fake safety

Visual rules:

- high contrast silhouettes
- pastel-neon palette over dark backdrop
- chunky readable geometry
- exaggerated signs and warning props
- pixel-ish HUD styling

## Tech Stack

- frontend: vanilla JS modules
- rendering: Three.js
- physics: custom lightweight AABB resolution
- backend: SpacetimeDB TypeScript module
- share flow: Web Share API with clipboard fallback later
- persistence: localStorage for local best score and optional display name cache

## Success Criteria

The game is succeeding if:

- first input to gameplay is almost immediate
- runs are short and addictive
- ghosts make the world feel alive without becoming visual noise
- leaderboard creates retry pressure
- the world stays stable and fair enough to learn
