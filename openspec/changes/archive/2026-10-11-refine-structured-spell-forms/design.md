## Context

Structured group/form controls share `pre-effects.hbs`, sheet context and CSS with Pre-Effects. Their IDs are persisted keys, while users primarily recognize display names. Implement after `redesign-pre-effect-authoring` to reuse its rows and icon controls.

## Goals / Non-Goals

**Goals:** Give every form control a meaningful label, keep group references valid, make reorder/delete local and obvious.

**Non-Goals:** Change spell variant selection at cast time, rewrite stored group IDs, or recolor the sheet.

## Decisions

1. Derive a `{value: id, label: displayName}` option list from current groups. Selection submits the existing ID; free text/datalist is removed. A standalone textual group entry was considered but cannot reliably constrain references.
2. Card headings prefer user name, then a short fallback for blank new entries. Move ID into closed `Erweitert`; do not delete or regenerate it on rename.
3. Put reorder/delete icon buttons in the card header outside `<summary>` where needed, with `data-tooltip`, accessible label and stable entry identity. Reuse shared Pre-Effect control styles without copying the mockup CSS.

## API Surface

- **Classes:** [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html).
- **Hooks:** None.
- **Utilities:** Existing form conversion only; check [Foundry helpers](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and the [wiki](https://foundryvtt.wiki/en/development/api) before adding any.

## Risks / Trade-offs

- [Renaming appears to change identity] → Display label and ID separately; save/reopen reference tests.
- [Reordering misidentifies a card] → Carry stable ID/index in action dataset and test first/last movement.

## Migration Plan

No migration. Rollback restores old template/context without changing stored IDs.

## Open Questions

None blocking; blank-name fallback text may follow existing new-entry behavior.

## Testing Strategy

Direct-import context tests verify ID-to-label mapping. E2E selects an existing group, changes cost, reorders, saves and reopens in the standard world; retain current structured-spell regression tests.
