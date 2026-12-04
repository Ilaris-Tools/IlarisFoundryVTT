## Why

A normal attack roll without a fixed target stores `success: false`, even after a later failed defense confirms a hit. Niederwerfen's Pre-Effect processor rejects that original roll, so a correctly failed defense can result in no resistance prompt or Liegend.

## What Changes

- Pass a confirmed-hit outcome to maneuver Pre-Effects after attack-versus-defense resolution while retaining the original roll total for difficulty.
- Keep successful defense and fumble paths from triggering on-hit effects.
- Cover the full UI path from maneuver selection through failed defense, resistance and Liegend.

This change modifies existing behavior; it does not remove supported functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `maneuver-pre-effects`: confirmed-hit handoff from combat resolution.

## Impact

`scripts/combat/dialogs/angriff.js`, Pre-Effect dispatch/processor, possibly armed-hit context. Foundry [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); no new Hook or utility planned.

## Testing Impact

Unit: normal attack total with failed defense dispatches once; defended hit dispatches none; critical/fumble cases retained. Extend E2E-035 with an actual attack dialog and defense dialog, then resistance and Liegend. Test-world attacker/defender fixtures must be restored.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the findings in [the review](../../../docs/develop/review-2026-10-28/review.md); the affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact is explicit. Migration/rollback: preserve existing documents, adjust only relevant source data where specified, and restore test-world fixtures after E2E; reverting code and repacking source data restores the prior behavior. UI ordering: not applicable (no new UI). Note: this is author self-review; implementation still needs focused runtime verification.
