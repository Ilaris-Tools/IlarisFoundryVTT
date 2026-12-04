## Context

`HeldenSheet` (`scripts/actors/sheets/held.js`) is an AppV2 sheet built from `HandlebarsApplicationMixin(ActorSheetV2)` via `IlarisActorSheet`. The effects tab is the `effekte` part (`scripts/actors/templates/held/tabs/effekte.hbs`), the seventh entry in `HeldenSheet.TABS.primary`, with `scrollable: ['']`.

`HeldenSheet._prepareContext` already builds the tab's data model in one place:

```js
context.effects = prepareEffectRows(this.actor.appliedEffects)
```

`prepareEffectRows` (`scripts/actors/sheets/effect-row-utils.js`) maps each `ActiveEffect` to `{ _id, name, flags, system, effectDurationLabel, armedChargesLabel, conditionSourcesLabel }`. Duration resolution is already authoritative: owner-turn effects read `system.ilarisTiming.remaining`, everything else reads the prepared native duration.

The template consumes that shape and renders `<a>` elements back to back, separated by literal `&nbsp; | &nbsp;`. Row actions reuse the sheet's `static actions` handlers declared in `IlarisActorSheet` (`scripts/actors/sheets/actor.js`), which read `target.dataset.itemid` and `target.dataset.itemclass`:

| Action         | Handler          | Requires                                 |
| -------------- | ---------------- | ---------------------------------------- |
| `itemCreate`   | `onItemCreate`   | `data-itemclass="effect"`                |
| `itemEdit`     | `onItemEdit`     | `data-itemid`, `data-itemclass="effect"` |
| `itemDelete`   | `onItemDelete`   | `data-itemid`, `data-itemclass="effect"` |
| `escapeEffect` | `onEscapeEffect` | `data-itemid`                            |

The Held sheet renders light and has no light/dark switching — only that one appearance exists today, unlike the dark item sheets.

## Goals / Non-Goals

**Goals:**

- Render every applied effect as its own row in one list, with separate columns for name, lifetime kind, remaining duration, charges and origin.
- Make the permanent/temporary distinction visible from a single derived rule, and sort temporary effects first.
- Provide filtering by lifetime kind and origin, plus free-text search, without touching persisted data.
- Keep every existing behavior that tests already guard: no delete action for Vorteil-sourced effects, no duration text on permanent effects, working Befreiungsprobe action.
- Keep the row helper a pure, unit-testable function.

**Non-Goals:**

- No change to how effects are applied, ticked, expired or deleted.
- No persistence of the filter state; it lives on the sheet instance only.
- No centralization of German labels across the system (a separate cross-cutting finding of the review).
- No reuse of the mockup's CSS or class names. `docs/develop/ui-review/mockups/04-actor-effects-tab.html` is an acceptance reference for structure and wording only.
- No extractable generic filter component; only one tab uses it.

## Decisions

### D1 — Derive `isPermanent` in `prepareEffectRows`, not in the template

`isPermanent` is defined as `!effectDurationLabel && !armedChargesLabel`: an effect that neither counts down nor carries charges does not tick, and is therefore permanent for display purposes.

Rationale: the two source values are already computed there, so the rule is a one-liner in the single place that owns row shaping. It is directly unit-testable, and it matches what `e2e-015` already asserts — permanent effects show no `Runden` text.

_Alternatives considered:_ a Handlebars-only condition (`{{#unless effect.effectDurationLabel}}`) duplicates the rule across template and origin logic; deriving it in `held.js` splits row shaping over two files.

### D2 — Classify by counters, never by origin

`isPermanent` must not be derived from `flags.ilaris.sourceType === 'vorteil'`. Vorteil effects are the common case, but passive spells (`Opferdolch (passiv)`) are equally permanent and are not Vorteil-sourced; conversely a timed effect can in principle be Vorteil-sourced. Origin is exposed separately as `sourceLabel`.

### D3 — Filter state lives on the sheet instance and filters the prepared array

The filter is `this.effectsFilter = { status: 'all' | 'temporary' | 'permanent', origin: string, query: string }`, read in `_preparePartContext` for the `effekte` part. The lifetime segments are `data-action` handlers that update the property and re-render.

The origin select and the search field cannot use `data-action`: in the running v14 client, `ApplicationV2#_attachFrameListeners` registers the action dispatcher for `click` and `auxclick` only (`#onClick` → `#onClickAction`), so a `<select>` or `<input>` would never reach an action handler for `change` / `input`. They bind their own listeners in `_onRender` instead — the same pattern `IlarisActorSheet._onRender` already uses for the health inputs. Because the full re-render replaces the search field, the caret position is restored after the render so typing stays continuous.

Re-render is a plain full `this.render()`. The `parts` option for re-rendering a single part could not be verified against the API docs (the public `render(options, _options)` wrapper delegates to a private method), so the implementation does not rely on it. A Held sheet re-render is already the normal path for actor updates, so this adds no new failure mode.

Rationale: `context.effects` stays the single source of truth, counts, rows and the empty state are derived from the same array in one pass, and the state survives the automatic re-renders the sheet performs on document updates because it lives on the long-lived application instance.

_Alternatives considered:_ toggling `hidden` on rendered rows in the click handler avoids a re-render but duplicates the counting and empty-state logic in JavaScript, outside the template. A module-level or setting-backed state would persist beyond the sheet session, which is not wanted.

### D4 — Sorting is part of the row helper

`prepareEffectRows` returns temporary rows first and permanent rows after, using a stable sort so the incoming `appliedEffects` order is preserved within each group. Sort position is presentation, so it belongs with the shaping and becomes testable instead of relying on template iteration order.

### D5 — Keep the existing action contract, add accessible controls

Row actions stay `data-action` + `data-itemid` + `data-itemclass="effect"`. They become real `<button>` elements with `aria-label` and `data-tooltip` instead of bare glyph links, addressing the review's accessibility finding without changing the handler signature. The Vorteil row keeps offering no delete action at all and explains the lock with a tooltip, so the tested negative stays true.

### D6 — Style with sheet-local classes on a table, orient on the existing colors

The list becomes a `<table>` with a `<thead>`, because the review's core problem was ambiguous, headerless columns. Styling goes into `scripts/actors/styles/actor-sheet.css` and must fit the Held sheet, which renders light and has no theme switching.

Color constraint: color work is deliberately out of scope. Light and dark mode color schemes are handled in a separate story, and every existing coloring stays as it is until that story lands. This change must therefore **reuse what the Held sheet already uses**, must not change any existing color, and must not introduce a new palette, a premature token layer, or additional hardcoded colors. System-set accents elsewhere (combat dialog result cards, `#b8860b` in `fertigkeit.hbs`) are deliberate and are not to be "cleaned up".

### D7 — Search matches name and origin label

Free-text search is a case-insensitive substring match over `name` and `sourceLabel`, trimmed. No fuzzy matching, no cross-field query syntax.

### D8 — Size columns against the actual Held content width

The first runtime screenshot showed that the five fixed-width non-name columns consumed almost the entire content area of the default Held sheet. With `table-layout: fixed`, the remaining name column collapsed and effect names painted over the lifetime badges. Allocate the six columns proportionally within the available width, keep the compact action controls, and allow names and secondary labels to wrap inside their cells. This is a presentation correction only; it does not change effect data, filters, actions, or the column order.

The default-width screenshot and a geometry assertion in E2E-055 SHALL verify that headers and row content stay within their columns. The before/after captures are recorded in `runtime-verification.md`.

## API Surface

**(a) Foundry classes extended or used**

| Class                                                                                                                         | Use                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html)                          | Base of `IlarisActorSheet` / `HeldenSheet`                                                                                                           |
| [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/classes/foundry.applications.api.HandlebarsApplicationMixin.html) | Parts, tabs and `data-action` dispatch for the sheet                                                                                                 |
| [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html)                           | Tab configuration (`TABS`), part rendering, `render()` for re-render after a filter change                                                           |
| [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)                                    | `name`, `disabled`, `duration`, `flags.ilaris.*`, `system.ilarisTiming`, `system.ilarisArmedCombat`, `system.ilarisCondition`, `system.ilarisEnding` |
| [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)                                                  | `actor.appliedEffects` continues to be the input                                                                                                     |

The class paths above follow the module layout read from the running Foundry v14 client bundle. The API documentation site was unreachable while this design was written, so the apply phase MUST confirm each page and the exact `render()` options for a partial re-render before relying on them.

**(b) Hook events listened to or triggered**

None. The sheet relies on its existing AppV2 render lifecycle; no Hook is added, removed or re-signatured. No Hook signature is asserted here because no Hook is touched.

**(c) `foundry.utils.*` helpers relied upon**

None required. `Array.prototype.filter`/`sort`/`toLowerCase` and string comparison suffice. If a helper turns out to be needed, check `foundry.utils.*` in the API docs and the community wiki (https://foundryvtt.wiki/en/development/api) before writing one.

## Risks / Trade-offs

- **[Row markup change breaks `e2e-015`]** → The assertions that target `a[data-action="itemEdit"]` as the text container must move to the row element. Both guarded behaviors (no delete for Vorteil effects, no `Runden` on permanent effects) must remain asserted; only the selector target changes.
- **[Filter state lost on re-render]** → Keep it on the application instance, never in the template or a module variable, and re-derive filtered rows in `_preparePartContext` so every render path is consistent.
- **[Silent disappearance of rows]** → Segment labels carry counts, the header states the total, and a hint names how many rows the active filter hides. Captured as a requirement, not left to styling.
- **[Counts drift from the rendered rows]** → Compute unfiltered and filtered sets once from the same prepared array.
- **[Sorting surprises users who rely on the current order]** → Sorting is limited to temporary-before-permanent with a stable sort; everything else keeps `appliedEffects` order.
- **[Table markup in a sheet]** → A `<table>` with `<thead>` is a deliberate choice for column clarity; if a table proves to fight Foundry sheet styling in the light theme, a list with explicit column labels is an acceptable fallback that keeps the same context shape.
- **[Fixed columns crowd out the name]** → The sum of fixed widths must not exceed the rendered content area. Check the actual default-width sheet and assert cell containment in E2E, rather than relying on DOM presence alone.
- **[Origin labels become a second label source]** → `sourceLabel` is defined next to the row shaping and documented; centralizing Ilaris labels system-wide stays out of scope and is tracked by the review, not this change.

## Migration Plan

No data migration: nothing is persisted and no document shape changes. Deployment is a normal sheet change. Rollback is reverting the template, `effect-row-utils.js` and the stylesheet together; because the filter state is instance-only, no stored data can be left behind.

## Open Questions

- Default filter: this design uses `Alle` with temporary effects sorted first, so nothing is hidden on open. Switching the default to `Temporär` later is a one-line change in the same place; the requirement is written to allow either but tests the `Alle` default.
- Should the origin filter list every `sourceType` value the system can produce, or only the four common ones (Vorteil, Zauber, Zustand, Manuell)? The mockup shows four; a complete list should be confirmed against the `sourceType` values actually written by the system during apply.

## Testing Strategy

**Testable units**

- `prepareEffectRows` in `scripts/actors/sheets/effect-row-utils.js` — pure function, existing pattern: direct import and call in `scripts/actors/_spec/effect-row-utils.spec.js`. New coverage: `isPermanent` for owner-turn, native-duration and charge-only effects; `sourceLabel` mapping per `sourceType`; sort order (temporary before permanent, stable within groups); preserved empty-string behavior of `effectDurationLabel` and `armedChargesLabel`.
- Filtering is a second pure step over the prepared rows. If it is extracted as a function next to the row helper, it is unit-testable with the same pattern; if it stays inline in `_preparePartContext`, it is covered by E2E instead. Prefer extracting, since it keeps the `held.js` change small.

**E2E coverage**

- New case: open the Held sheet, switch to the Effekte tab, assert all rows are listed by default, then filter to `Temporär` and assert the permanent row disappears and the count/hint text changes, then use the search field. Environment: one GM (`e2e-gm`), world `ilaris-e2e-world-v14363-r1`, an actor that has both a Vorteil-sourced and a timed effect.
- Regression: `e2e-015-effekte-tab` must be adapted, not weakened — it is the only case that guards the Vorteil no-delete rule and the "no duration on permanent effects" rule.
- Shared code: the `nav [data-tab="effekte"]` click is repeated across several specs; promote an `openEffectsTab(page, actorName)` helper into `e2e/shared/fixtures/foundry.ts` while touching this area.
