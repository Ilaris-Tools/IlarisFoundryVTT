## Context

`zone-editor.hbs` currently renders irrelevant fields for other shapes/lifecycles. Stored `system.zone` values may include data for a previously selected mode, so conditional display must not mutate hidden values accidentally.

## Goals / Non-Goals

**Goals:** Show only applicable controls, provide meaningful defaults and visible guidance, preserve complete zone data and runtime behavior.

**Non-Goals:** New zone shapes, revised timing rules or zone placement logic.

## Decisions

1. Compute explicit visibility flags from current shape, lifecycle, duration source and resistance enabled state in sheet context. The template uses these flags; no game rule is inferred from CSS visibility alone.
2. Hide inactive controls without clearing their values; submission must preserve unrelated stored fields or deliberately normalize only where current model already does. Test toggling back before save and after reopen.
3. Use one label/input pair per row and visible hint text. Use the existing default difficulty `12` from `pre-effect-item.js` and `zone-profile.js`; the mockup's `14` is an example, not a new rule default. Avoid raw HTML in `data-tooltip`.
4. Keep the existing absent-zone add affordance rather than rendering a new empty zone card; the mockup explicitly allows this choice.

## API Surface

- **Classes:** [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html).
- **Hooks:** None.
- **Utilities:** Existing form utilities only; consult [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api) before adding one.

## Risks / Trade-offs

- [Hidden fields are dropped by form submission] → Confirm update semantics and test round-trip of inactive values.
- [Difficulty default contradicts rules] → Inspect model/default and zone tests before choosing numeric value.

## Migration Plan

No stored-data migration. Rollback restores editor partial/context.

## Open Questions

Reconfirm the existing difficulty default at apply time if the model changed after this proposal.

## Testing Strategy

Unit-test visibility context/defaults and round-trip serialization. E2E switches the dependent choices and verifies visible controls plus saved zone values; rerun existing zone lifecycle cases.
