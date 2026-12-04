## Context

The shared Item editor is assembled from `pre-effects.hbs` and partials, with manual event delegation in `pre-effect-item.js`. Summary helpers already provide German data summaries. The review's mockup is a structural reference; its `mk-*` CSS is not production code.

## Goals / Non-Goals

**Goals:** Make authoring scannable and accessible, keep all editable data and actions, and establish reusable rows/buttons for the two dependent editor changes.

**Non-Goals:** New data fields, effect resolution, compendium changes, color or theme work.

## Decisions

1. Keep each Pre-Effect as `<details>` with a `<summary>` containing only title/chips; put a sibling delete button outside the summary. This preserves progressive disclosure and avoids nested click targets. An always-open card was considered but would make long spell forms unwieldy.
2. Build groups in feature-specific Handlebars partials and pass display labels from existing summaries/config, not concatenated raw keys. Technical fields live in closed `Erweitert` sections and retain their input names.
3. Align label/control rows using sheet-scoped CSS without overriding Foundry form layout globally. Route authoring buttons through `data-action` with explicit entry identity rather than a DOM ancestry scan. Check existing AppV2 action handling before converting listeners; keep one consistent form/size/placement hierarchy and give `.ilaris-info` a local style using current colors.
4. Convert fixed one-option controls to clear read-only text only when their current value remains visible; preserve saved values. Keep all existing colors.

## API Surface

- **Classes:** [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) for sheet context, actions and Item updates.
- **Hooks:** None added or changed.
- **Utilities:** No new `foundry.utils.*` helper anticipated; check existing form handling and the [community wiki](https://foundryvtt.wiki/en/development/api) before adding one.

## Risks / Trade-offs

- [Collapsed advanced fields hide an error] → Keep validation messages visible at card level and expand the affected area on invalid submission.
- [Delegated actions collide] → Give each button a distinct action/entry identity and test nested modifier deletion.
- [Visual width fix affects other sheets] → Scope CSS under the pre-effect editor root.

## Migration Plan

No schema migration. Revert template, context, action handlers and scoped styles as a unit.

## Open Questions

None blocking. Exact chip wording can use the existing summary helper output.

## Testing Strategy

Use direct-import unit tests for summary/context functions and spy on real sheet handlers where practical. Extend `e2e-027` to save/reopen a representative effect, inspect advanced fields, and exercise delete/add; rerun `e2e-044`. Confirm an editable supernatural Item in the standard E2E world.
