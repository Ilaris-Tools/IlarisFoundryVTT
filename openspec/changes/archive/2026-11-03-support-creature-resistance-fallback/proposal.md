## Why

A Pre-Effect can request a skill or talent that a creature does not own. The current resolver searches only `actor.profan.fertigkeiten` and aborts, leaving the target unable to resolve a legitimate resistance.

## What Changes

- Define and display a deterministic resolution path for creatures missing the requested skill or talent: use a documented equivalent only when the actor data supplies it; otherwise surface an explicit GM/manual decision.
- Avoid inventing proficiency values or silently treating a missing field as a failed test.
- Keep ordinary character resistance unchanged.

This change modifies existing behavior; it does not remove supported functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `resist-dialog-ux`: missing creature skill/talent handling.

## Impact

Pre-Effect resistance handler and dialog template. Foundry [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html); no new Hook planned; inspect `foundry.utils.getProperty` and existing actor accessors.

## Testing Impact

Unit: creature with exact skill, equivalent field and no field; no fabricated PW. New E2E resistance prompt for a creature lacking the requested skill, with explicit GM path and cleanup in test world.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the findings in [the review](../../../docs/develop/review-2026-10-28/review.md); the affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact is explicit. Migration/rollback: preserve existing documents, adjust only relevant source data where specified, and restore test-world fixtures after E2E; reverting code and repacking source data restores the prior behavior. UI ordering: the missing-data message precedes the manual decision. Note: this is author self-review; implementation still needs focused runtime verification.
