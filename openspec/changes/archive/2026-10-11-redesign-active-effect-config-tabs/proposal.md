## Why

The Active Effect editor duplicates a duration tab ID, omits editable Foundry duration fields, and repeats headings with invalid legend markup. [Review I1–I8](../../../docs/develop/ui-review/index.md), [mockup 07](../../../docs/develop/ui-review/mockups/07-effect-config-tabs.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#7--active-effect-tabs) provide a four-tab design and resolve the Core-duration decision.

## What Changes

- Modify the existing four tabs to `Details`, `Dauer`, `Modifikatoren`, `Änderungen`, each with one label and stable order; replace the Core duration tab entry rather than append a duplicate ID.
- In `Dauer`, expose the existing Ilaris duration choices (`Keine (Standard)`, `Eigener Zug`, `Unbegrenzt`) and editable Core `duration.value`, `duration.units`, `duration.expiry` in a clearly marked `Foundry-Dauer` subgroup that says it does not drive Ilaris mechanics.
- Use valid fieldsets/legends, semantic modifier cards, and a footer outside the scrollable tab body. Retain effect data, submission and current colors.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `active-effects`: Replace the existing config-tab requirement with the four-tab and duration-field contract.

## Impact

`scripts/effects/ilaris-effect-config.js`, `scripts/effects/templates/ilaris-*-tab.hbs`, and local styling. Foundry API: [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/classes/foundry.applications.api.HandlebarsApplicationMixin.html); `foundry.utils.expandObject` may be used by the existing submit path. No new Hook.

## Testing Impact

Unit: cover unique tab IDs/order and submitted Ilaris/Core duration values using existing effect-config tests or create `scripts/effects/_spec/ilaris-effect-config.spec.js`. E2E: open an Actor effect, change and reopen both duration groups, scroll a long modifier list and reach footer. One GM, editable Actor effect in `ilaris-e2e-world-v14363-r1`; no extra players. Reuse actor/effect fixture.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Editor structure plus restoration of editable Core duration fields; effect timing semantics unchanged.
- **Affected requirements:** Existing `active-effects` config requirement must be modified, retaining its other behavior.
- **API evidence:** Review inspected running v14 client behavior; apply rechecks official ActiveEffectConfig, tab and submit APIs and wiki utilities.
- **Testing impact:** Save/reopen both duration paths and ensure no regression to Ilaris ticking.
- **Migration/rollback:** No data migration; old Core values remain and become editable. Revert config/templates together.
- **UI ordering:** Exactly Details → Dauer → Modifikatoren → Änderungen; footer remains a separate non-scrolling part. Mockup 07 governs headings and groups.
