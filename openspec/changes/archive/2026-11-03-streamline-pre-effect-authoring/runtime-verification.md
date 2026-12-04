# Runtime Verification: streamline-pre-effect-authoring

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** isolated baseline copy on `http://127.0.0.1:30001`
**Source revision:** uncommitted task work

## Applicability

This change alters the rendered Pre-Effect editor and ActiveEffect duration tab, plus next-save normalization of persisted Item data. Verify the actual Foundry sheets, save/reopen behavior, no-damage resistance path, and theme-aware warning.

## Traceability

| Case  | Requirement scenario / task                                                                                                            | Player-visible behavior                                                                                                                                                   |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | `Pre-Effect outcomes share one authoring group`; tasks 2.1, 4.1                                                                        | Damage, independent side effects, and Ilaris modifiers are added within “Wirkungen” and persist after reopening.                                                          |
| RV-02 | `Empty resistance cards omit irrelevant outcome controls`; `Damage-derived side effects cannot be authored twice`; tasks 2.2, 2.3, 4.2 | Empty side-effect choices stay collapsed; Feuer shows automatic Nachbrennen without offering a duplicate; independent Erfrieren still requests resistance without damage. |
| RV-03 | `Foundry duration warning is visually and accessibly distinct`; tasks 2.4, 4.3                                                         | The warning icon and text are clear in both application themes, including that Foundry and modules may still use the Core fields.                                         |

## Preconditions and baseline

- **World / user / scene:** Dedicated `ilaris-e2e-world-v14363-r1`; E2E-027 runs as GM and player where the resistance prompt requires the target owner.
- **Actors, items, packs, and settings:** Published `HatAlles` baseline; configured spell pack contains `Ignifaxius Flammenstrahl`; `Ilaris.fertigkeiten-und-talente` supplies Athletik and Akrobatik; damage type and side-effect settings contain the standard Feuer → Nachbrennen mapping.
- **Baseline IDs/state to restore:** Use the E2E-027 and E2E-057 fixtures; retain and restore the Actor snapshot, temporary imported spell Item, created ActiveEffect, and original `core.uiConfig` setting.
- **Restart action:** `Restart`, because the implementation changes code, Handlebars, and CSS. Check `Status` immediately before the E2E run.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [community API wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Affected surface(s):** ItemSheetV2 Pre-Effect editor and ActiveEffect duration tab.
- **Required order / placement:** Each Pre-Effect card shows “Auslöser und Dauer”, then one “Wirkungen” group containing damage, Nebeneffekte, and Ilaris-Modifikatoren, then resistance controls. The Foundry-duration warning stays inside the Core duration fieldset.
- **Must remain visible / unchanged:** The add choices remain available when their editors are empty; damage-derived side effects remain visible as read-only provenance; no-damage side effects and their resistance configuration remain usable.
- **Shared vs. concrete ownership:** The shared Pre-Effect partial owns the common group; the concrete Item sheet keeps its existing form and save lifecycle.
- **Theme scope:** `both`; the duration warning uses theme colors and must remain readable in light and dark application themes.
- **Visual reference:** Approved order and behavior in the OpenSpec design; screenshots from E2E-027 and E2E-057 after the coordinated run.

## Cases

### RV-01 — Add and reopen the three outcome types

- **Trace:** `Author adds one of three outcomes`; task 4.1
- **Status:** `passed`
- **Fixture/setup:** Open the imported Ignifaxius spell in E2E-027 and its Pre-Effects tab.
- **Visible player path:** Add a Pre-Effect; use the damage, independent Nebeneffekt, and Ilaris-Modifikator choices inside “Wirkungen”; save, close, and reopen the sheet.
- **Expected visible result:** All three editors appear under one heading, the chosen controls retain their values, and no local modifier stacking control appears.
- **Visual assertion:** Check the stated order, visibility, and overflow; retain an E2E-027 screenshot.
- **State corroboration:** Confirm saved Item values after each add and after reopening; confirm newly authored modifiers have no `stacking` key.
- **`page.evaluate` use:** Fixture setup, saved document inspection, and cleanup only; authoring actions use the visible sheet.
- **Console/page errors:** Collect and fail on unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts` output and screenshot.
- **Cleanup:** Delete the exact imported spell Item and restore the Actor/settings snapshots.
- **Result / unverified boundary:** Passed in E2E-027; the saved authoring screenshot was inspected after the 19/19 UI rerun.

### RV-02 — Keep side effects contextual and independent

- **Trace:** `Feuer already provides Nachbrennen`; `Independent side effect remains possible`; `Resistance without side effect`; tasks 4.1 and 4.2
- **Status:** `passed`
- **Fixture/setup:** Configure the standard Feuer → Nachbrennen mapping and open a Pre-Effect card with resistance.
- **Visible player path:** Inspect the collapsed empty Nebeneffekt add control; configure Feuer damage and inspect its automatic summary; author Erfrieren without damage, configure resistance, cast through the player flow, and answer the resistance request.
- **Expected visible result:** The empty checklist stays collapsed, automatic Nachbrennen is shown without an independent Nachbrennen choice, and independent Erfrieren remains available and prompts for resistance without damage.
- **Visual assertion:** Retain the E2E-027 screenshot and verify the section order and collapsed/expanded state.
- **State corroboration:** After save/reopen, the exact Feuer duplicate is omitted while Erfrieren and unknown IDs remain; the no-damage cast creates the expected resistance request.
- **`page.evaluate` use:** Settings and Item fixture setup, document/chat inspection, and exact cleanup only; use visible UI to configure and cast.
- **Console/page errors:** Collect and fail on unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts` output and screenshot.
- **Cleanup:** Delete only recorded temporary Items/messages and restore the exact settings, Actor snapshot, and player targets.
- **Result / unverified boundary:** Passed in E2E-027, including automatic damage-derived provenance and an independent no-damage resistance path.

### RV-03 — Inspect the Core duration warning in both themes

- **Trace:** `User views the duration tab`; task 4.3
- **Status:** `passed`
- **Fixture/setup:** Open the E2E-057 temporary ActiveEffect and select “Dauer”.
- **Visible player path:** Inspect the warning in light theme, change the Foundry application theme to dark, and inspect it again.
- **Expected visible result:** The warning icon and text are visibly distinct and readable; text explains that Core duration fields do not drive Ilaris timing and Foundry/modules can still use them.
- **Visual assertion:** Check contrast, clipping, and warning placement; retain light and dark screenshots.
- **State corroboration:** Existing E2E-057 save/reopen assertions continue to verify both Ilaris timing and Core duration values.
- **`page.evaluate` use:** Change/restore the test theme and inspect document state only; the warning is verified on the visible sheet.
- **Console/page errors:** Collect and fail on unexpected diagnostics.
- **Evidence:** `e2e/cases/e2e-057-effect-config-ui/e2e-057-effect-config-ui.spec.ts` output and screenshots.
- **Cleanup:** Restore the original `core.uiConfig`, delete the exact created ActiveEffect, and restore the Actor baseline.
- **Result / unverified boundary:** Passed in E2E-057; the light and dark warning screenshots were inspected for contrast and clipping.

## Teardown record

- **Created IDs removed:** The E2E-027 and E2E-057 fixture teardowns removed their recorded temporary documents and messages.
- **Settings, targets, documents, chat, map objects, and effects restored:** Theme and test settings were restored; the isolated baseline world was used for the final run.
- **Termination/failure cleanup verified:** Both suites passed again after the broad run, 19/19, with their teardown assertions.

## Final assessment

- **Passed cases:** RV-01 through RV-03.
- **Failed / blocked / not-run cases:** None; E2E-027 and E2E-057 passed 19/19 on the final visual rerun.
- **Unexpected console diagnostics and disposition:** No unexpected product diagnostics in passing cases.
- **Runtime validation conclusion:** Grouped authoring, contextual side effects, and the theme-aware warning are verified in the Foundry v14 UI.
