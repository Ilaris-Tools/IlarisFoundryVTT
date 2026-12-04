## Why

A clean Ignifaxius applies Nachbrennen through the Feuer damage type, while an older owned copy additionally selects Nachbrennen as an explicit Pre-Effect and asks for another resistance test. The spell editor does not make the ballistic profile visible, and the applied Nachbrennen effect lacks useful rule information.

## What Changes

- Label automatic damage-type side effects separately from optional standalone side effects and prevent duplicate application of the same effect in one hit.
- Expose the stored ballistic setting in the spell sheet and explain its defense flow before casting.
- Display Nachbrennen's rule and remaining owner-turn window on its Active Effect without altering the existing lifecycle.

This change modifies existing behavior; it does not remove supported functionality.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `elemental-side-effects`: prevent duplicate side-effect resolution and clarify authoring.
- `ballistic-spell-resolution`: visible ballistic configuration.
- `nachbrennen-effect`: effect details and remaining duration.

## Impact

Spell Item sheet, side-effect processor, damage type configuration, Active Effect sheet/row. Foundry [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); no new Hook planned; reuse existing effect flags and `foundry.utils.getProperty` where appropriate.

## Testing Impact

Unit: Feuer plus explicit Nachbrennen resolves once; standalone side effect still works. Extend E2E-042/043 with owned stale configuration, visible ballistic state, and Nachbrennen details. GM and player in the test world; restore test-owned source data.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the findings in [the review](../../../docs/develop/review-2026-10-28/review.md); the affected requirements are listed above. API evidence is linked in Impact and must be checked again against Foundry v14 before implementation. Testing impact is explicit. Migration/rollback: preserve existing documents, adjust only relevant source data where specified, and restore test-world fixtures after E2E; reverting code and repacking source data restores the prior behavior. UI ordering: specified in What Changes and refined in design.md. Note: this is author self-review; implementation still needs focused runtime verification.
