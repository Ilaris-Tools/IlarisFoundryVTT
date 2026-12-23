## Why

The target picker grows with the number of scene tokens. On crowded scenes its confirmation button can move beyond the viewport, preventing players from completing their selection. Finding a particular target also becomes unnecessarily difficult.

## What Changes

- Bound the dialog to the available viewport, keep its controls accessible and scroll the target list independently.
- Add immediate name search and combinable filters for the currently viewed encounter and token disposition, as well as a distance/name sort choice. Show all eligible targets by default.
- Preserve selections while search and filters change, and keep self-targeting available independently of encounter membership. Provide clear empty and unavailable-encounter states.
- Preserve existing eligibility, Foundry target synchronization, hook contracts and cancellation behavior; neither encounter filtering nor sorting changes what may be selected.
- This modifies existing user-facing behavior without changing stored document data or removing functionality.

## Capabilities

### New Capabilities

- `target-selection-usability`: Scalable target selection, search, encounter-aware filtering and reliable selection state.

### Modified Capabilities

- None. This complements the existing `combat` target-selection requirements.

## Impact

The target-selection ApplicationV2, Handlebars template and combat dialog styles are affected; no compendium or migration is expected. Relevant Foundry APIs are [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Game](https://foundryvtt.com/api/v14/classes/foundry.Game.html), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [Token](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Token.html). Existing Ilaris hooks `Ilaris.preTargetSelection` and `Ilaris.targetSelectionComplete` must retain their contracts; no new Foundry hook or utility is assumed. Verify the API and community helpers before implementation.

## Testing Impact

Add unit coverage for search, ordering, encounter membership, duplicate names and persistent selections; preserve existing tests unless a documented expectation intentionally changes. Add deterministic Foundry E2E coverage with many tokens, a small viewport, player and GM visibility, multiple encounters, filtering, self-selection, cancel and target synchronization. Assess existing target/defense E2E cases 010 and 011 and related spell selection cases for regressions. Use an isolated or safely cleaned test world and delete only test-created documents.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is limited to the existing picker; the new requirements complement `combat` and preserve its selection and synchronization contract. API evidence is linked above, but exact v14 signatures and combatant visibility need verification during apply. Unit and E2E impact is specified, including existing regression tests. No persistent data migration is planned; rollback restores the old dialog. UI order is search and filters, selection status and scrollable list, then an always-accessible action footer. The current eligibility check is not a general line-of-sight check; this change must not broaden it or disclose hidden encounter membership.
