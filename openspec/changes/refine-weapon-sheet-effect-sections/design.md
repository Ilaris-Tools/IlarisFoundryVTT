## Context

Both weapon templates contain legacy enchantment markup and include `item-effect-applications.hbs`, which can repeat the same heading. They also render property actions when no property exists. The migration action is an exceptional operation visible in the ordinary sheet.

## Goals / Non-Goals

**Goals:** One enchantment heading, all legacy/Item-owned entries visible, clear property empty state and migration affordance.

**Non-Goals:** Change effect application, legacy compatibility, damage calculation or color styling.

## Decisions

1. Keep both data sources during the compatibility period but let the shared partial own the single section heading. Pass legacy and Item-owned rows as separate sublists if they need different controls. Removing the legacy block was considered unsafe while legacy flags remain readable.
2. Add empty text only when the property list is empty, leaving `+ Eigenschaft hinzufügen` available.
3. Gate migration action with the same ownership/GM policy as the handler and add an explanatory warning before use; do not auto-run it. Preserve the existing method and confirmation behavior if present.
4. Apply identical template changes to melee and ranged sheets, extracting shared markup only if that reduces duplication without broad sheet refactoring.

## API Surface

- **Classes:** [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html).
- **Hooks:** None added or changed.
- **Utilities:** Existing context helpers only; check [Foundry utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api) before new utility code.

## Risks / Trade-offs

- [Unified heading hides a source] → Test legacy-only, Item-only and mixed weapon data.
- [Migration action visibility differs from authorization] → Match handler permission check and test GM/player views.

## Migration Plan

No automatic migration. Existing effect sources remain; rollback is template/context only.

## Open Questions

Inspect current migration handler's permission and confirmation semantics during apply before selecting the final warning wording.

## Testing Strategy

Unit-test context for mixed enchantments and migration permission. E2E opens both weapon types, checks a single heading and saved effects, empty-property message and action permissions.
