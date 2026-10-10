# Runtime Verification: redesign-active-effect-config-tabs

**Scope:** runtime-relevant
**Status:** complete
**World:** ilaris-e2e-world-v14363-r1
**Server:** http://127.0.0.1:30000
**Source revision:** current uncommitted implementation

## Applicability

The ActiveEffectConfig tabs, Core duration inputs, timing submission and footer layout change. A real v14 editor must confirm rendering, persistence and geometry.

## Traceability and UI acceptance contract

| Case  | Scenario / task                                 | Player-visible behavior                                                   |
| ----- | ----------------------------------------------- | ------------------------------------------------------------------------- |
| RV-01 | Four tabs; tasks 2.1/3.1/4.1                    | Details, Dauer, Modifikatoren, Änderungen appear once in order            |
| RV-02 | Duration choice and Core editing; tasks 2.2/4.1 | Three Ilaris types plus separate editable Foundry duration values persist |
| RV-03 | Long content and submit; tasks 2.3/4.1          | Footer remains reachable outside scrolling duration/modifier content      |

The duration tab orders Ilaris counting, expiry, optional Core start data and Foundry duration. The Foundry fieldset explains that its values do not drive Ilaris Initiativephasen. Legends are inside fieldsets; the existing theme colors and Core tab icons remain. The native Changes tab and key autocomplete must remain functional.

## Preconditions and baseline

- GM session and published HatAlles baseline. E2E-057 records the original Actor ActiveEffect IDs, creates one flagged effect, deletes that exact ID in teardown, restores the Actor system/Item snapshot and verifies the original effect IDs.
- Code/template/style changes require `node utils/foundry-lifecycle.mjs Restart`, then `Status`, before the central run.
- API evidence: [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html), [wiki](https://foundryvtt.wiki/en/development/api). Installed v14 Core duration template/context and blank-expiry normalization were inspected.

## Cases

### RV-01 / RV-02 / RV-03 — Edit and reopen durations

- **Status:** passed on 2026-10-09; E2E-057 duration case passed in the coordinated two-case run (39.2 seconds total)
- **Visible path:** actor sheet → Effekte tab → flagged effect edit → Dauer tab; select each of Keine, Eigener Zug, Unbegrenzt; fill Ilaris and Core duration inputs; scroll; click visible submit button; close and reopen. Inspect Modifikatoren and Änderungen tabs.
- **Expected result:** four tabs once, both duration groups visible, selected type and Core value/units/expiry persist for all three choices; footer geometry is inside window after scrolling.
- **Evidence:** `e2e/cases/e2e-057-effect-config-ui/e2e-057-effect-config-ui.spec.ts`; screenshots under `test-results/ui-effect-config-final/e2e-057-effect-config-ui-e-9b85e-e-with-Core-duration-fields-chromium/`: `effect-duration-0.png`, `effect-duration-1.png`, `effect-duration-2.png`. The orchestrator visually inspected `effect-duration-1.png`; duration groups were readable and the footer remained outside the scrolling tab.
- **State corroboration:** Actor ActiveEffect document after each save. `page.evaluate` is limited to fixture, document inspection, geometry inspection and cleanup; edits/navigation use the visible UI.
- **Cleanup:** passed: close apps, delete the exact flagged ActiveEffect ID through `Actor.deleteEmbeddedDocuments`, restore Actor system/Items, compare exact original Actor effect IDs and assert the published baseline. Console warnings, console errors and page errors were captured by channel; only precise known warnings could be accepted. The output contains no accepted-diagnostic attachment, and the case passed its unexpected-diagnostic assertion.

### RV-04 — Modifier card and inherited Core tabs

- **Status:** passed on 2026-10-09; E2E-057 modifier case passed in the same coordinated run
- **Visible path:** edit flagged effect from Actor Effekte tab, open Modifikatoren, add a card, enter numeric value `2`, scroll and save; reopen the effect and visit Modifikatoren, Details and Änderungen.
- **Expected result:** labeled modifier card persists with value `2`; Core Details and Änderungen stay reachable and the native add-change control remains visible. Footer stays inside the window after modifier scrolling.
- **Evidence:** `test-results/ui-effect-config-final/e2e-057-effect-config-ui-e-a0417--inherited-Core-tabs-usable-chromium/effect-modifier-card.png`; the orchestrator visually inspected it and found the modifier card readable, with the footer outside scrolling content. The test checked ActiveEffect value `2`, reopened it and reached inherited Details/Änderungen including the native add-change control.
- **Cleanup:** same exact created-effect deletion and original-ID verification as above.

## Final assessment

Both E2E-057 cases passed (39.2 seconds combined). Duration and modifier screenshots were produced; the orchestrator inspected the duration-1 and modifier images and accepted readability and footer placement. Teardown removed exact created effects and verified the original Actor effect IDs and published baseline. The final full Jest run passed 1,127/1,127 tests, lint passed, and the diff passed whitespace review.
