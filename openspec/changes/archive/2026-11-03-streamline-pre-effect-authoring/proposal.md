## Why

The Pre-Effect editor separates related outcomes and shows controls that are irrelevant to the current effect. Authors can also select a side effect already supplied by the damage type, then see a warning about a choice that does nothing.

## What Changes

- **Modifies existing behavior:** Put damage, independent side effects, and Ilaris modifiers in one “Wirkungen” group with three explicit add choices.
- **Modifies existing behavior:** Show only configured effects and relevant controls; keep the automatic damage-type side effect visible as a read-only summary. Prevent redundant new selections and normalize already saved duplicates without losing unrelated data.
- **Modifies existing behavior:** Present the Foundry-duration notice as an accessible, theme-aware warning with an icon.
- Preserve independent no-damage side effects and their resistance request.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `edit-sheet-information-architecture`: Effect authoring layout and contextual disclosure.
- `elemental-side-effects`: Redundant authoring choices and independent side-effect visibility.
- `active-effects`: Foundry-duration warning presentation.

## Impact

The shared Pre-Effect Handlebars partial, its Item-sheet context/actions, and the ActiveEffect duration template change. Foundry APIs touched: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html). Hook events: none added or changed. Existing `foundry.utils` helpers: inspect `deepClone`/`mergeObject` before changing editor state; do not add a parallel data utility.

## Testing Impact

Unit scenarios: derived versus independent side-effect options, duplicate normalization, and preservation of legacy selections. Update editor-context tests. E2E: update `e2e-027` (including its stale “Nebeneffekte” heading assertion) and `e2e-057`; verify the three add paths, light/dark warning, save/reopen, and no-damage side-effect resistance in `ilaris-e2e-world-v14363-r1` as GM and player. Reuse `e2e/shared` item-sheet helpers where possible.

## Proposal Self-Review

Decision: **PASS**. Scope covers B02, B05, and B08 without changing resistance math. Delta requirements cover grouping, contextual disclosure, duplicate prevention, and warning presentation. API evidence is linked above and in the design; no Hook signature changes. Unit/E2E impact includes the stale heading assertion and independent-side-effect regression. Migration is next-save normalization of exact duplicates only, with Item backup as rollback. UI order is duration/trigger, then one Wirkungen group, then resistance; the Foundry-duration warning remains in its own tab.
