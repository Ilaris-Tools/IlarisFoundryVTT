## Why

Combat dialogs mix untranslated roll mode text, ungrouped explanations and ambiguous action controls. [Review D1–D8](../../../docs/develop/ui-review/index.md), [mockup 05](../../../docs/develop/ui-review/mockups/05-combat-dialog.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#5--kampfdialog) establish a clearer layout without changing combat math.

## What Changes

- Modify melee, ranged and supernatural dialog templates to label roll mode in German, place hints under their fields, group `Bannung beschworener Wesenheit`, and make `Manöver` a heading above a collapsible list.
- Correct the ranged size-class result label, keep Magieresistenz available independently of target selection, use real buttons for clickable summaries, and use a spell-specific semantic class for spell results.
- Preserve all result-card color accents, existing roll actions and calculated values.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `combat`: Add presentation and accessibility requirements for combat roll dialogs.

## Impact

`scripts/combat/templates/dialogs/*.hbs`, `scripts/combat/dialogs/*.js`, and layout rules in `scripts/combat/styles/combat-dialogs.css`. Foundry API: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) where used, [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html). No new Hook or utility; preserve existing `game.i18n` roll-mode values while supplying German display labels.

## Testing Impact

Unit: extend `scripts/combat/_spec/combat-dialog-handlers.spec.js` for the same values/actions after control changes. E2E: cover one attack and one spell dialog, German labels, independent MR control, and submitted roll; retain existing combat E2E outcomes. One GM and existing attacker/target Actors in `ilaris-e2e-world-v14363-r1`; no extra players. Share a dialog locator only if repeated.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Dialog presentation and accessible controls; no roll formula or damage pipeline change.
- **Affected requirements:** Adds UI behavior to `combat`.
- **API evidence:** Existing dialog implementation inspected; apply confirms v14 AppV2/DialogV2 signatures and community helpers.
- **Testing impact:** Assert submitted roll data and correct result labels, not only DOM tags.
- **Migration/rollback:** No persistent change; revert templates/style/handlers together.
- **UI ordering:** Input groups remain left and result cards right; `Bannung` has its own group, `Manöver` heads its expandable list. Mockup 05 is structural only.
