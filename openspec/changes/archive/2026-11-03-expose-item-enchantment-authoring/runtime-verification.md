# Runtime Verification: expose-item-enchantment-authoring

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `8ac8cc19`

## Applicability and traceability

The spell editor and weapon sheet now expose Item-target Pre-Effects. The source of truth is the actual weapon Item Active Effect.

| Case  | Requirement / task            | Player-visible behavior                                                                              |
| ----- | ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| RV-01 | Item-target authoring, 3.1    | Bannschwert shows its Item target and damage-type override in the editor.                            |
| RV-02 | Enchanted weapon display, 3.1 | The weapon shows its effective MAGISCH damage type, source, base type, and a change-derived tooltip. |

## Preconditions and baseline

Use the published E2E world with HatAlles and the Bannschwert source. The world had unrelated existing items, wounds, effects and target-selection settings at test start. A temporary local wrapper backed up their exact IDs and data, temporarily restored the E2E baseline, and restored those identified changes in `finally`. The wrapper was removed after verification; the backup remains in `.tmp/test-world-extra-items-backup.json`. `PackAndRestart` was run after compendium changes; `Status` confirmed readiness. Consulted Foundry v14 Item, ActiveEffect, ItemSheetV2 and foundryvtt.wiki helper guidance.

## UI acceptance contract

The Pre-Effect card shows Item target types and changes with a summary. The weapon sheet keeps the base damage type visible while displaying the effective value and source. Hovering an enchantment row shows the concrete change in German. The existing dark theme is in scope; no light-theme styling was changed.

## Cases and evidence

- **RV-01 — pass:** E2E-049 opens Bannschwert in the real spell editor and asserts the Item-target controls and damage-type value. `page.evaluate` is used for fixture setup and document corroboration. Evidence: `e2e/cases/e2e-049-weapon-enchantments/e2e-049-weapon-enchantments.spec.ts` and `evidence/bannschwert-source-editor.png`.
- **RV-02 — pass:** E2E-049 enchants a selected weapon, opens its sheet, asserts MAGISCH and the prior base type, and hovers the row to assert that the tooltip describes the effect. It then releases the binding. Evidence: the same spec, `evidence/bannschwert-weapon-sheet.png`, and `evidence/bannschwert-weapon-tooltip.png`.

## Teardown and final assessment

The E2E case removes only its own enchantment documents and restores its actor snapshot. The world-preserving wrapper restores the user's pre-existing items, effects, wounds and settings with original IDs. The focused runtime case passed; the complete Jest suite and lint passed. No unexpected browser diagnostic was reported by the case. No separate migration was needed.
