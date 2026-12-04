# Runtime Verification: show-beta-coverage-on-spell-items

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree

## Applicability

The supernatural Item sheet changes visibly and reads a generated shipped registry. An actual Foundry client must load the asset and render the category in the intended order.

## Traceability

| Case  | Requirement scenario / task                           | Player-visible behavior                                               |
| ----- | ----------------------------------------------------- | --------------------------------------------------------------------- |
| RV-01 | Partial spell in its compendium; tasks 4.1–4.2        | `Teilweise` and manual remainder appear on Aerofugo before rule text. |
| RV-02 | Imported Item retains provenance; tasks 4.1–4.2       | Owned copy says `Stand der Kompendiumvorlage`.                        |
| RV-03 | Same-name house rule has no provenance; tasks 4.1–4.2 | No shipped beta classification appears.                               |

## Preconditions and baseline

- **World / user / scene:** Dedicated `r1` world, GM user; scene state is irrelevant.
- **Actors, items, packs, and settings:** Shipped `Ilaris.zauberspruche-und-rituale` pack contains Aerofugo `AHKVpJV10EfGqeAZ`; two test-owned world Items are temporary.
- **Baseline IDs/state to restore:** Record created Item IDs and delete only those IDs.
- **Restart action:** `Restart`, since JavaScript, template, and static asset changed without `_source/` edits.
- **Foundry v14 API / wiki references consulted:** Official `Item` and `ItemSheetV2` API; community wiki timed out.

## UI acceptance contract

- **Affected surface:** supernatural Item sheet form.
- **Required order:** name header, read-only beta status, `Regeltext`, automation controls.
- **Must remain visible:** name and full rule text; category text must not overflow or imply automation for manual entries.
- **Shared vs. concrete ownership:** exact lookup is shared helper; placement is owned by `uebernatuerlich_talent.hbs`.
- **Theme scope:** active dark theme; inherited styles only, with screenshot inspection.
- **Visual reference:** the written order above and `e2e-061` screenshot.

## Cases

### RV-01 — Partial compendium spell

- **Trace:** Partial spell scenario; tasks 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** Existing Aerofugo in shipped pack.
- **Visible player path:** Open the actual compendium Item sheet through its Foundry Document API and inspect the rendered player-facing sheet. The first directory-based locator was brittle; the test was changed to render the same exact source Document directly.
- **Expected visible result:** `Teilweise` and the specific `Manuell:` remainder before `Regeltext`.
- **Visual assertion:** Verify order, no clipping, and attach an Item-sheet screenshot.
- **State corroboration:** Exact source UUID resolves to the generated 814-entry registry.
- **`page.evaluate` use:** Source existence and UUID inspection, then opening the real Item sheet; player-visible assertions inspect the rendered DOM.
- **Console/page errors:** Capture and require none.
- **Evidence:** `e2e/cases/e2e-061-in-game-beta-coverage/e2e-061-in-game-beta-coverage.spec.ts`.
- **Cleanup:** Close the sheet and compendium window.
- **Result / unverified boundary:** `e2e-061` passed with Teilweise and Manuell visible on the source sheet.

### RV-02 — Owned source copy

- **Trace:** Imported Item retains provenance; tasks 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** Create a temporary world Item with exact `flags.core.sourceId`.
- **Visible player path:** Open the Item in the sidebar.
- **Expected visible result:** Source classification is qualified as `Stand der Kompendiumvorlage`.
- **Visual assertion:** Status follows name and precedes rule text.
- **State corroboration:** The copy's sourceId equals the reviewed source UUID.
- **`page.evaluate` use:** Test fixture creation and provenance inspection only.
- **Console/page errors:** Capture and require none.
- **Evidence:** `e2e-061`.
- **Cleanup:** Delete the recorded created Item ID.
- **Result / unverified boundary:** `e2e-061` passed with `Stand der Kompendiumvorlage` on the linked world Item.

### RV-03 — Same-name house rule

- **Trace:** Same-name house rule has no provenance; tasks 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** Create a temporary world Item with the same name and no provenance.
- **Visible player path:** Open the Item in the sidebar.
- **Expected visible result:** No shipped beta coverage panel.
- **Visual assertion:** Name and rule text remain visible.
- **State corroboration:** No sourceId or compendiumSource persists.
- **`page.evaluate` use:** Test fixture creation and provenance inspection only.
- **Console/page errors:** Capture and require none.
- **Evidence:** `e2e-061`.
- **Cleanup:** Delete the recorded created Item ID.
- **Result / unverified boundary:** `e2e-061` passed: the same-name house-rule Item had no shipped beta panel.

## Teardown record

- **Created IDs removed:** both world Items created by `e2e-061` were removed by tracked ID.
- **Settings, targets, documents, chat, map objects, and effects restored:** no settings or actor state were changed; source compendium Item was read-only.
- **Termination/failure cleanup verified:** the successful case verified both created IDs absent after teardown.

## Final assessment

- **Passed cases:** RV-01 through RV-03 in `e2e-061`.
- **Failed / blocked / not-run cases:** none remain for this change.
- **Unexpected console diagnostics and disposition:** none in the successful case.
- **Runtime validation conclusion:** passed in the Foundry v14 test world. The sheet was opened through its Document API because the compendium sidebar label locator could not find the source entry in the first run.
