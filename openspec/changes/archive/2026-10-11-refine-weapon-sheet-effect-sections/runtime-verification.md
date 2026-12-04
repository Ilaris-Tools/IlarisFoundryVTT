# Runtime Verification: refine-weapon-sheet-effect-sections

**Scope:** runtime-relevant
**Status:** pass — mixed-source runtime and visual acceptance; historical migration boundary recorded
**World:** ilaris-e2e-world-v14363-r1
**Server:** http://127.0.0.1:30000
**Source revision:** current uncommitted implementation

## Applicability

Both weapon ItemSheetV2 templates and the shared enchantment partial change. The mixed legacy/Item-owned case and release actions require actual Foundry documents and rendered sheets.

## Traceability and UI acceptance contract

| Case  | Scenario / task                               | Player-visible behavior                                                                               |
| ----- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| RV-01 | Mixed enchantments; tasks 2.1/4.1             | One Aktive Verzauberungen heading, both entries and their release controls on melee and ranged sheets |
| RV-02 | Empty properties and migration; tasks 2.2/4.1 | Explanatory empty state and add control; authorized migration explanation/confirmation                |

The shared partial owns the unified section, while each weapon template owns its property empty state and migration notice. Item and legacy effects retain distinct release actions; no palette change or automatic migration. Armor reuse of the shared partial remains Item-only.

## Preconditions and baseline

- GM session and published HatAlles baseline. E2E-049 snapshots Actor source/embedded IDs, creates a test spell and two cloned weapons, and restores the Actor afterward.
- Code/template/style changes require `node utils/foundry-lifecycle.mjs Restart`, then `Status`, before the central run.
- API evidence: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html), [wiki](https://foundryvtt.wiki/en/development/api).

## Cases

### RV-01 — Mixed source presentation and release

- **Status:** passed on 2026-10-10; E2E-049 two-case final run passed (39.8 seconds)
- **Visible path:** actor sheet → Kampf tab → edit cloned melee weapon; inspect combined section, release actions and empty property text; repeat for cloned ranged weapon. Existing Bannschwert case casts through the spell dialog and releases its Item effect through weapon UI.
- **Expected result:** each sheet has one heading and both entries, their actions are visible, empty properties have guidance, and the add control remains.
- **Evidence:** `e2e/cases/e2e-049-weapon-enchantments/e2e-049-weapon-enchantments.spec.ts`, screenshots `test-results/ui-weapons-postcapture-final/e2e-049-weapon-enchantment-d789e--and-Item-enchantments-once-chromium/nahkampfwaffe-mixed-enchantments.png` and `fernkampfwaffe-mixed-enchantments.png`, plus existing Bannschwert screenshots. Reviewed copies are in `docs/develop/ui-review/implemented/`.
- **State corroboration:** each fixture weapon has exact legacy flag and Item ActiveEffect IDs. `page.evaluate` creates only fixture data and inspects documents; UI opening and release are visible.
- **Cleanup:** close apps, remove test-owned enchantments, restore Actor snapshot and dice source, clear chat, verify published baseline. Console warnings/errors and page errors are captured.
- **First runtime result:** The existing Bannschwert behavior assertions passed, but teardown rejected Foundry v14 compatibility warnings from numeric `ActiveEffect` change `mode` reads in `item-target-effects.js` and `weapon-enchantments.js`. Those readers now use the documented string `type`, with focused unit coverage for priority, text override, and damage type.
- **Corrected runtime result:** After `Restart`, E2E-049 passed both cases with no compatibility warnings. The first mixed-source screenshots showed both entries and controls, but their labels and buttons touched and a transient release notification covered the upper sheet. The shared section now gives each entry and control its own row and waits for that exact notification to disappear before screenshots. Weapon-local sizing keeps the sheet content within its standard width. The final run checks the content and visible text geometry both before and after each screenshot; both sheets passed. The orchestrator inspected the final images: all labels, the single heading, and each release control are readable.

### RV-02 — Migration visibility and confirmation

- **Status:** not applicable to a modern persisted Item; covered by focused unit tests
- **Schema boundary:** The weapon `system.eigenschaften` field is `ArrayField(ObjectField)` in `scripts/items/model-data/models.js`. Foundry v14 `ArrayField._cast` converts a plain legacy object by retaining only numeric keys; a named object such as `{stumpf: true}` becomes an empty array before the sheet sees it. `isOldEigenschaftenFormat` consequently cannot be true for a newly created or updated modern Item through the documented Document API. Mutating `_source` to force the button into view would test an unsupported transient state.
- **Expected result for historical data if encountered:** the handler-authorized editor sees the explanation and button; canceling confirmation leaves the source unchanged. Unit tests cover Actor-owned and world-Item owner/GM permission, unauthorized denial, confirmation cancellation and source preservation.
- **Unverified boundary:** historical pre-schema source data may display differently when loaded in a real migrated world. The published E2E world cannot safely reproduce it through Document APIs.

## Final assessment

The final E2E-049 run passed both cases after Restart/Status and visual review. The full unit suite passed 1,127/1,127 tests, lint passed, and the mixed-source sheets met their geometry assertions before and after capture. Migration display/permission is unit verified, with the modern-schema live boundary recorded above.

## Horizontal layout follow-up

Screenshot review found a cramped shared weapon section and raised a possible horizontal clipping issue. The shared weapon CSS now bounds the form section to its viewport and permits nested flex inputs to shrink; it preserves the existing image size and colors. E2E-049 checks content width/scroll position, key element bounds, actual heading/button text ranges, and every clipping or scrolling ancestor both before and immediately after capture. The final two-case run passed these assertions on both weapon types. Root inspected the new melee and ranged images and accepted the full left labels, heading and release controls. The earlier conflicting image readback is superseded by this captured run and measured geometry.
