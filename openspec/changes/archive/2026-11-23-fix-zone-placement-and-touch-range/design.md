## Context

The normal finalization path reads the preview shape, but the observed position loss is not yet reproduced. Form or quality changes can intentionally invalidate previews, and the player path drops its draft before GM completion. Touch circles use a zero-range center check; the range-increase maneuver currently supplies a roll penalty but no range bonus.

## Goals / Non-Goals

**Goals:** Correct the observed behavior with existing mechanisms and preserve unrelated rules.

**Non-Goals:** Broad unrelated redesign or weakening existing tests.

## Decisions

Reproduce the user's exact edit/cast path first, including coordinates, rotation and GM/player paths; distinguish normal finalization from intentionally invalidated previews and rejected requests. Preserve existing form-change invalidation unless requirements are expressly revised. For touch placement establish a clear allowed distance from the caster that permits intended touch placement without treating area radius as casting range. Ensure the documented Berührung-to-2-Schritt range maneuver affects it. Validate grid and boundary behavior.

The confirmed Scene draft supplies the active Region geometry in both cast paths. A free circle with authored range zero can be placed in a caster-occupied space or an immediately adjacent space according to the active grid. In a gridless scene it can be placed on the caster's token shape. With one selection of `Reichweite erhöhen`, the pivot is limited to 2 Schritte measured from the token center. Further selections double the range, as for other numeric ranges.

## UI Acceptance Contract

`Zone platzieren` remains above `Würfelaktionen`. `Zone platziert` appears beside it after the Scene draft is confirmed. The native map preview reflects pointer movement and rotation, and an out-of-range click displays a warning while keeping the preview open. Form changes clear the placement and show a notice. Rejected delegated finalization displays an error. No theme-specific styling changes.

## API Surface

Consult the Foundry v14 API links in the proposal and community wiki; verify relevant documents, Hooks and `foundry.utils.*` helpers against the installed version before implementation. Prefer existing shared system helpers and document APIs.

`RegionLayer#placeRegion` uses the documented `preConfirm` callback. `TokenDocument#getOccupiedGridSpaceOffsets` and `BaseGrid#testAdjacency` supply touch placement on gridded scenes. Delegated finalization reports through an `updateChatMessage` observation of the cast message, and the GM entry point keeps the authenticated `updateActor` hook. The existing `foundry.utils.randomID` helper identifies draft and cast requests.

## Testing Strategy

Add behavior-derived unit regression coverage in or near `scripts/combat/zones/_spec/zone-region-adapter.spec.js` after checking the actual test layout. Exercise the user-visible Foundry path in an isolated world using `e2e/cases/e2e-048-wall-of-flames-zone/e2e-048-wall-of-flames-zone.spec.ts and e2e/cases/e2e-047-zone-target-filters/e2e-047-zone-target-filters.spec.ts` as starting points. Test GM/player paths where relevant, inspect console errors, and preserve existing assertions. Run pack-all and restart if compendium source data changes.

## Risks / Trade-offs

Verify the current world and configurations separately from the checked-in sources. Do not modify shared test-world state without controlled setup and cleanup. Existing spec requirements and valid distinct events must remain intact.
