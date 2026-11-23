## Context

Aeolitus is ballistic and zoned. The generic attack hook consults selected actors, while the zone pipeline directly applies effects and skips ballistic target resolution. E2E-038 tests post-cast effects rather than actual defense ordering.

## Goals / Non-Goals

**Goals:** Correct the observed behavior with existing mechanisms and preserve unrelated rules.

**Non-Goals:** Broad unrelated redesign or weakening existing tests.

## Decisions

For initial zone activation derive eligible targets from zone geometry, reuse the existing per-target ballistic defense service, and resolve the pre-effect/resistance exactly once only after an unsuccessful or declined defense. Support multiple targets, GM/player flows, successful defense, and no manual target selection. Do not make damage depend on a resistance unrelated to that effect. Determine and document the intended Langer Atem later-entry/turn policy from rules before extending defense to those triggers; do not silently change their behavior.

## API Surface

Consult the Foundry v14 API links in the proposal and community wiki; verify relevant documents, Hooks and `foundry.utils.*` helpers against the installed version before implementation. Prefer existing shared system helpers and document APIs.

## Testing Strategy

Add behavior-derived unit regression coverage in or near `scripts/combat/_spec/ballistic-spell-resolution.spec.js` after checking the actual test layout. Exercise the user-visible Foundry path in an isolated world using `e2e/cases/e2e-038-spell-zone-lifecycle/e2e-038-spell-zone-lifecycle.spec.ts and e2e/cases/e2e-042-ballistic-spell-resolution` as starting points. Test GM/player paths where relevant, inspect console errors, and preserve existing assertions. Run pack-all and restart if compendium source data changes.

## Risks / Trade-offs

Verify the current world and configurations separately from the checked-in sources. Do not modify shared test-world state without controlled setup and cleanup. Existing spec requirements and valid distinct events must remain intact.
