## Context

The AppV2 zone administration already has an informative empty state and data-action controls. Only text hierarchy and warning semantics need adjustment. There is no static mockup for review E.

## Goals / Non-Goals

**Goals:** Remove duplicate title, use grammatical member counts, render warnings as list items.

**Non-Goals:** Change zone reconciliation, permissions, actions or color weighting.

## Decisions

1. Keep the AppV2 window title as the sole main title; replace the inner `<h2>` with scene context text. This leaves window navigation clear without repeating text.
2. Format member count from numeric data (`1 Mitglied`, otherwise `N Mitglieder`) in the existing summary helper. Do not use `Mitglied(er)`.
3. Render malformed-zone entries as `<ul><li>` with zone name and reason. Keep warnings above the valid-zone list and preserve the empty state.

## API Surface

- **Classes:** [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html).
- **Hooks:** None added.
- **Utilities:** None required; inspect [Foundry utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api) before new helper code.

## Risks / Trade-offs

- [Summary count loses zero/unknown case] → Unit-test 0, 1 and many.
- [Warning styles rely on `<p>`] → Update only local selector and check rendered list.

## Migration Plan

No data migration; rollback template and summary formatter.

## Open Questions

None.

## Testing Strategy

Direct-import summary tests and existing dialog unit spies; E2E verifies a warning list plus an action on valid zone, restoring scene state afterward.
