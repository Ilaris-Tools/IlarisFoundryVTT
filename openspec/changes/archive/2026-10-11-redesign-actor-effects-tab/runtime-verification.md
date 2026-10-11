# Runtime Verification: redesign-actor-effects-tab

- **Scope:** runtime-relevant (Held sheet UI)
- **Status:** complete
- **World:** `ilaris-e2e-world-v14363-r1`
- **Server:** `http://127.0.0.1:30000`
- **Source revision:** `8deb17d9` plus the 2026-10-09 layout correction in this change

## Applicability

The new Effekte table and filter are visible Foundry UI. A screenshot taken on 2026-10-09 revealed that the initial fixed column widths crowded the name column and let names overlap the lifetime badges. This verification records the correction at the default Held sheet width.

## Traceability

| Case  | Requirement scenario / task                                                                           | Player-visible behavior                                           |
| ----- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| RV-01 | `Columns remain readable at the default Held sheet width`; tasks 9.1–9.4                              | Six readable columns without overlapping names, badges or actions |
| RV-02 | `Default view lists every effect`; `Filtering to temporary hides permanent rows`; task 9.3            | Counts, filters and search still work after the layout correction |
| RV-03 | `Vorteil-sourced effect offers no delete action`; `Permanent effect shows no duration text`; task 9.3 | Existing row actions and duration display still work              |

## Preconditions and baseline

- **World / user / actor:** Foundry v14 Build 363, `ilaris-e2e-world-v14363-r1`, `e2e-gm`, Held `HatAlles`.
- **Baseline:** the read-only capture showed 22 applied effects, all permanent. The capture created or changed no documents.
- **Restart action:** `Status` confirmed the world ready; `Restart` loaded the changed stylesheet before E2E and the second screenshot. No compendium `_source/` data changed.
- **API / wiki references:** the existing change design documents `ActorSheetV2`, `HandlebarsApplicationMixin`, `ApplicationV2`, `ActiveEffect` and `Actor`. This correction only adjusts CSS and an E2E geometry assertion; it adds no Foundry API calls or helper assumptions.

## UI acceptance contract

- **Surface:** seventh Held-sheet tab, `Effekte`.
- **Order:** heading and create button, filter controls, then the table columns Name, Art, Restdauer, Ladungen, Herkunft and Aktionen.
- **Must remain visible:** one row per effect; permanent/temporary badge; duration and charges when present; origin; the existing action controls.
- **Ownership:** the Held sheet owns this table and its stylesheet; no shared sheet layout changes.
- **Theme scope:** the current Held sheet has one light appearance. Color redesign remains outside this change.
- **Visual reference:** [before](../../../docs/develop/ui-review/img/14-actor-effekte-tab-overlap.png) and [after](../../../docs/develop/ui-review/img/15-actor-effekte-tab-corrected.png); [UI acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#4--effekte-tab-am-held).

## Cases

### RV-01 — Columns remain separate and readable

- **Trace:** `Columns remain readable at the default Held sheet width`; tasks 9.1–9.4.
- **Status:** pass.
- **Fixture/setup:** baseline `HatAlles`; no document mutation. The real Held sheet was opened and its Effekte tab selected through the shared Playwright UI helper.
- **Expected visible result:** names and badges stay in separate cells; long text wraps inside its own column; six headings and action controls remain visible.
- **Visual assertion:** inspected the default-width screenshot after restart. No text or badge crosses into the neighboring column. E2E-055 additionally asserts a usable name-column width and checks every rendered row cell for horizontal overflow.
- **State corroboration:** none needed for a CSS-only change; no persisted data was written by the capture.
- **`page.evaluate` use:** only waited for document fonts before screenshot; no central player action was performed through evaluation.
- **Evidence:** [overlapping layout](../../../docs/develop/ui-review/img/14-actor-effekte-tab-overlap.png), [corrected layout](../../../docs/develop/ui-review/img/15-actor-effekte-tab-corrected.png), `e2e/cases/e2e-055-effects-tab-filter/e2e-055-effects-tab-filter.spec.ts` (1 passed).
- **Cleanup:** none needed for the screenshot.
- **Result / unverified boundary:** passes at the default Held sheet width. No separate narrow-window or alternate-theme claim is made.

### RV-02 — Filters retain their behavior

- **Trace:** filter requirement scenarios; task 9.3.
- **Status:** pass.
- **Fixture/setup:** E2E-055 creates three named effects with known duration, charges and origin on `HatAlles` and records their IDs.
- **Visible player path:** open Effekte, select the duration segment, choose an origin, search, and reset.
- **Expected visible result:** row counts, badges, hidden-row hint and filtered rows respond correctly; the effect documents do not change when filtering.
- **Visual assertion:** the geometry check runs on the full default list before filter interactions.
- **State corroboration:** E2E compares the Actor document before and after filter interactions.
- **`page.evaluate` use:** limited to fixture creation, document inspection and exact-ID cleanup.
- **Evidence:** E2E-055, 1 passed after Foundry restart.
- **Cleanup:** created ActiveEffect IDs removed in `afterEach`; actor defaults restored by the shared fixture.
- **Result / unverified boundary:** pass.

### RV-03 — Existing effect-row controls remain usable

- **Trace:** Vorteil no-delete and permanent no-duration scenarios; task 9.3.
- **Status:** pass.
- **Fixture/setup:** E2E-015 uses baseline Vorteil effects and creates one named timed test effect.
- **Visible player path:** open Effekte, inspect the Vorteil row, create and delete the test effect through the sheet controls.
- **Expected visible result:** Vorteil row has an edit action and explanatory lock, no delete action and no duration; the timed effect shows its duration and can be deleted.
- **Visual assertion:** row and action controls are asserted as visible in the actual sheet.
- **State corroboration:** exact created effect ID is deleted and the Actor snapshot is restored.
- **`page.evaluate` use:** limited to test setup, document inspection and cleanup.
- **Evidence:** E2E-015, 1 passed after Foundry restart.
- **Cleanup:** created effect removed; actor defaults restored by the shared fixture.
- **Result / unverified boundary:** pass.

## Teardown record

- The screenshot capture changed no documents. E2E-015 and E2E-055 use their established exact-ID and snapshot restoration paths; both finished successfully.
- Temporary screenshot and diagnostic test files were removed after the captures.
- No settings, targets, Tokens, Regions or chat messages were changed by the layout correction.

## Browser diagnostics

A separate read-only tab-open run collected console warnings/errors and `pageerror` events. It found **no console errors or page errors**. It found four Foundry v14 deprecation warnings from existing numeric `ActiveEffectChange#mode` reads in `scripts/effects/pre-effects/item-target-effects.js:204–205`, plus two baseline warnings for missing Waffeneigenschaft `Test`. The traces originate outside the Effekte-tab presentation code and appeared during world initialization or Actor preparation. They are recorded here as separate cleanup candidates; this visual pass does not claim those warnings are resolved.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03.
- **Failed / blocked / not-run cases:** none in the stated default-width, light-theme scope.
- **Other checks:** `npm test -- --runInBand --silent` passed 80 suites and 1079 tests; `npm run lint -- --no-fix` passed; `openspec validate redesign-actor-effects-tab --strict` passed.
- **Conclusion:** the column overlap is corrected in the running Foundry world. The captured default view and E2E geometry assertion agree; unrelated startup warnings remain documented above.
