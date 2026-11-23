## Context

Persistent zones use the generic name Ilaris Zone. The damage processor knows the source item but damage chat messages drop that context, including for damage too low to cause wounds.

## Goals / Non-Goals

**Goals:** Correct the observed behavior with existing mechanisms and preserve unrelated rules.

**Non-Goals:** Broad unrelated redesign or weakening existing tests.

## Decisions

Prefer the source item name for new regions, and resolve the existing spell UUID for old generically named regions without replacing deliberate renames. Offer a discoverable, read-only name and brief effect summary on hover or equivalent in the normal token layer; account for overlapping zones, visibility, permissions and active levels without intercepting token actions. Propagate optional source context through direct and owner-routed damage to escaped chat content for both wound and no-wound messages. Do not change mechanics or disclose hidden zones.

## API Surface

Consult the Foundry v14 API links in the proposal and community wiki; verify relevant documents, Hooks and `foundry.utils.*` helpers against the installed version before implementation. Prefer existing shared system helpers and document APIs.

## Testing Strategy

Add behavior-derived unit regression coverage in or near `scripts/combat/zones/_spec/zone-lifecycle.spec.js and scripts/combat/dialogs/_spec/shared-dialog-helpers.spec.js` after checking the actual test layout. Exercise the user-visible Foundry path in an isolated world using `e2e/cases/e2e-039-wall-traversal-trigger and e2e/cases/e2e-048-wall-of-flames-zone` as starting points. Test GM/player paths where relevant, inspect console errors, and preserve existing assertions. Run pack-all and restart if compendium source data changes.

## UI Acceptance Contract

On the normal token layer, inspecting a visible zone shows its source name first and a short effect summary beneath it. For overlapping zones, provide a way to distinguish every permitted zone. Information must remain readable and dismiss when inspection ends, without blocking token selection, movement, or existing controls. A zone damage message identifies its source alongside the existing damage result; messages without an identified source retain their existing behavior. Hidden or inaccessible zones must not be revealed.

## Risks / Trade-offs

Verify the current world and configurations separately from the checked-in sources. Do not modify shared test-world state without controlled setup and cleanup. Existing spec requirements and valid distinct events must remain intact.
