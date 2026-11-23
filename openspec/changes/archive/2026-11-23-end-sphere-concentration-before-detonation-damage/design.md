## Context

spell-spheres.js marks the sphere spent, but removes concentration provenance only after the caster can take its damage. E2E-051 puts the caster outside the blast.

## Goals / Non-Goals

**Goals:** Correct the observed behavior with existing mechanisms and preserve unrelated rules.

**Non-Goals:** Broad unrelated redesign or weakening existing tests.

## Decisions

Retire or exclude precisely the detonating application before resolving its damage, including all Actor, Token and marker provenance. Keep the existing blast, self-damage, falloff, idempotence, and concentration checks for independently active applications. Do not suppress checks globally.

## API Surface

Consult the Foundry v14 API links in the proposal and community wiki; verify relevant documents, Hooks and `foundry.utils.*` helpers against the installed version before implementation. Prefer existing shared system helpers and document APIs.

## Testing Strategy

Add behavior-derived unit regression coverage in or near `scripts/effects/_spec/concentration-lifecycle.spec.js` after checking the actual test layout. Exercise the user-visible Foundry path in an isolated world using `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` as starting points. Test GM/player paths where relevant, inspect console errors, and preserve existing assertions. Run pack-all and restart if compendium source data changes.

## Risks / Trade-offs

Verify the current world and configurations separately from the checked-in sources. Do not modify shared test-world state without controlled setup and cleanup. Existing spec requirements and valid distinct events must remain intact.
