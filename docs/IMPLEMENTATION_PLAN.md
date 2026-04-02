# Implementation Plan

## Phase 1: Core Endless Prototype

Goal: have a fun local loop in the browser without backend dependencies.

Deliverables:

- player movement and jump
- gravity and AABB collisions
- camera follow on X
- endless deterministic segment generation
- death ends run and restarts immediately
- score and local best score

## Phase 2: Cute-Chaotic Feel

Goal: make the prototype memorable.

Deliverables:

- expressive 2.5D character puppet
- blink, bounce, and death squash
- fake-safe signage
- early troll hazards
- screen feedback, sound stubs, and message cadence

## Phase 3: Structured Troll Design

Goal: make the infinite world feel intentionally evil instead of random.

Deliverables:

- segment archetype library
- hazard socket system
- difficulty ramp by distance band
- one-shot local trap state
- readability pass on unfair events

## Phase 4: SpacetimeDB Integration

Goal: add social persistence without breaking local play.

Deliverables:

- TypeScript server module tables and reducers
- generated client bindings
- player name + loadout sync
- run submission to leaderboard
- local fallback path when backend is absent

## Phase 5: Live Ghost Presence

Goal: make the world feel shared.

Deliverables:

- nearby presence queries by segment
- translucent ghost rendering
- name labels above ghosts
- interpolation and visibility budget rules
- spawn-area filtering to avoid clutter

## Phase 6: Polish and Submission Readiness

Goal: make the jam build clean, stable, and easy to share.

Deliverables:

- better onboarding through trap language
- stronger visual style pass
- Web Share API integration with clipboard fallback
- deployment and HTTPS validation
- final jam submission checklist

## Open Follow-Up Tasks

- add actual troll mechanics from the full design list
- wire Web Audio API SFX
- add proper share CTA after death
- add live leaderboard UI panel
- add cosmetic preset selection
- filter impossible or boring segment combinations
