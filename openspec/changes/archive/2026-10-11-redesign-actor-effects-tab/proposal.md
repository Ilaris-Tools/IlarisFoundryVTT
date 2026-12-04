## Why

The Held Effekte tab renders every applied effect as a single run-on line of links separated by raw pipe characters (`Zauberer I | Zauberer II | `). Players cannot tell permanently active effects (typically inherited from a Vorteil) from timed ones, and there is no way to filter or search the list. In play, temporary effects are the ones a player actually needs to see.

This is the first vertical slice cut from the UI review of the effect-extension branch: findings F1–F6 in `docs/develop/ui-review/index.md`, screenshot `docs/develop/ui-review/img/13-actor-effekte-tab.png`, and mockup `docs/develop/ui-review/mockups/04-actor-effects-tab.html`.

## What Changes

- **List instead of prose:** each applied effect becomes a table row with the columns Name, Art, Restdauer, Ladungen, Herkunft and Aktionen.
- **Permanent vs. temporary becomes visible:** a derived `isPermanent` flag (`!effectDurationLabel && !armedChargesLabel`) drives an `Art` pill (`⟳ Temporär` / `∞ Dauerhaft`). Temporary effects sort first so the relevant rows are on top without any interaction.
- **Filter bar:** segmented buttons `Alle (n) / Temporär (n) / Dauerhaft (n)` defaulting to `Alle`, plus an origin select (Vorteil, Zauber, Zustand, Manuell), a free-text search and a result count. A hint line names how many rows a filter hides; "Filter zurücksetzen" only appears while a filter is active.
- **Preserved behavior:** Vorteil-sourced effects still offer no delete action, and permanent effects still show no duration. Row actions remain Bearbeiten, Löschen and Befreiungsprobe, guarded exactly as today.
- **Additive, not breaking:** the tab stays the seventh tab, the `effekte` part name and the `data-action` contract (`itemCreate`, `itemEdit`, `itemDelete`, `escapeEffect` with `data-itemid` / `data-itemclass`) are unchanged. `isPermanent` is derived at render time and is not persisted, so there is no data-model migration.
- **Mockup:** `docs/develop/ui-review/mockups/04-actor-effects-tab.html` is the acceptance reference. It deliberately uses mockup-only CSS classes; the implementation must use Foundry sheet markup and must not copy the mockup's CSS.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `actor-sheets`: the "Held effect rows display remaining duration and armed charges" requirement is extended from a plain display rule into a row-based list with a permanent/temporary classification, and two new requirements cover that classification and the filter bar.

## Impact

- **Code:** `scripts/actors/templates/held/tabs/effekte.hbs` (list markup and filter bar) and `scripts/actors/sheets/effect-row-utils.js` (`isPermanent`, `sourceLabel`, `disabled`; existing duration/charge labels preserved). `scripts/actors/sheets/held.js` may need to pass filter-relevant context, and `scripts/actors/styles/actor-sheet.css` gains the row and filter styling. No data-model or compendium `_source/` change.
- **Foundry v14 classes:** [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html), [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/classes/foundry.applications.api.HandlebarsApplicationMixin.html) and [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) for parts, tabs and `data-action` handling; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) for `disabled`, `duration` and `flags`; [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) for `appliedEffects`.
- **Existing Hooks touched:** none. The sheet re-renders through its normal AppV2 lifecycle; no new Hook is proposed.
- **Utilities:** no new `foundry.utils.*` helper is required. Verify against the official utility docs and the community wiki before adding one during implementation.
- **UI:** German-facing labels and the existing `data-action` contract stay intact. Only presentation and client-side filtering change. Acceptance reference: `docs/develop/ui-review/mockups/04-actor-effects-tab.html` together with the **Muss übereinstimmen** items of section 4 in `docs/develop/ui-review/acceptance-criteria.md`.
- **Open API checks (apply-phase tasks):** the API docs could not be fetched while this proposal was written, so the apply phase must verify the class paths above, confirm that AppV2 `actions` handlers receive the element carrying `data-itemid`, and confirm that client-side row filtering does not need a re-render of the `effekte` part.

## Testing Impact

- **New unit scenarios:** extend `scripts/actors/_spec/effect-row-utils.spec.js` with `isPermanent` for an owner-turn effect, a native-duration effect and an effect carrying only armed charges; `sourceLabel` for `vorteil`, `uebernatuerlich`, `maneuver` and `manual`; and the preserved empty-string behavior of `effectDurationLabel` / `armedChargesLabel` for permanent effects.
- **Existing unit tests to update:** `scripts/actors/_spec/effect-row-utils.spec.js` asserts the returned row shape, so the added keys must be reflected without weakening the existing duration and charge assertions.
- **New E2E case:** a focused case under `e2e/cases/` that opens the Effekte tab on a Held actor, asserts that the default view lists every effect, that switching to `Temporär` hides the permanent rows and updates the count and hint, and that the free-text search narrows the list. The existing `e2e-015` already proves the underlying data (Vorteil effect present, no duration).
- **Existing E2E cases affected:** `e2e-015-effekte-tab` asserts `a[data-action="itemEdit"][data-itemid=…]` is visible **and carries the effect text** (`not.toContainText('Runden')`), so those assertions must move to the row while keeping both behaviors covered. `e2e-045-fesselranken-pre-effect` targets `section.tab.effekte [data-action="escapeEffect"][data-itemid=…]`, which survives if the action contract is kept. `e2e-039-wall-traversal-trigger` and `e2e-043-nachbrennen-effect` only click `nav [data-tab="effekte"]` and should be unaffected.
- **E2E environment:** one GM (`e2e-gm`) on `ilaris-e2e-world-v14363-r1`; a Held actor with at least one Vorteil-sourced effect and one timed effect is required. No additional players. Shared-code candidate: promote the repeated `nav [data-tab="effekte"]` click into an `openEffectsTab(page, actorName)` helper in `e2e/shared/fixtures/foundry.ts`, since four specs already repeat it.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Presentation and client-side filtering of the Held Effekte tab, plus the derived permanent/temporary classification. No new persistence, no changes to effect application, duration ticking or deletion semantics.
- **Affected requirements:** The existing `Held effect rows display remaining duration and armed charges` requirement is carried into the delta and extended with row rendering and preserved negatives; two ADDED requirements cover the classification rule and the filter. The full requirement text is copied into the delta so nothing existing is silently dropped.
- **API evidence:** Class paths follow the module layout read from the running Foundry v14 client bundle (`app/applications/api/*`, `app/applications/sheets/*`). The API documentation could not be fetched during this phase, so the proposal does not rely on unverified signature claims; explicit verification tasks are part of `tasks.md` and the open checks are named under Impact.
- **Testing impact:** Unit coverage extends the existing row-shape spec without weakening duration/charge assertions. `e2e-015` must be adapted because it asserts on the current link-based markup; the behavior it guards (no delete for Vorteil effects, no duration on permanent effects) stays covered. A new case covers filtering.
- **Migration and rollback:** No migration. `isPermanent` is derived at render time; rollback is reverting the template, the row helper and the stylesheet together.
- **UI ordering:** The tab order, part name and action contract are unchanged. The only ordering decision is the default filter (`Alle`) with temporary effects sorted first, which is captured as a requirement so it is testable. Mockup `04-actor-effects-tab.html` is the named acceptance reference.
