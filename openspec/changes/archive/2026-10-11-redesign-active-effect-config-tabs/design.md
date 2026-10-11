## Context

`IlarisActiveEffectConfig` replaces Core `PARTS.duration` but appends another `duration` tab entry. Its replacement template omits Core duration inputs; submitting updates only rendered fields. The review checked the running v14 client and chose to expose Core fields with a disclaimer.

## Goals / Non-Goals

**Goals:** One stable four-tab interface, valid fieldset hierarchy, reachable Core duration editing and an anchored footer.

**Non-Goals:** Change owner-turn expiry, Core duration mechanics, or introduce a separate fifth tab.

## Decisions

1. Map the inherited `TABS.sheet.tabs` entries to updated labels and explicit order, then insert `ilarisModifiers` once. Avoid duplicate IDs; existing duplicate behavior depends on internal tab preparation.
2. Keep `PARTS.duration` as one Ilaris template, adding a separate `Foundry-Dauer` fieldset with `duration.value`, `duration.units`, `duration.expiry` inputs and a prominent German note that these fields do not drive Ilaris Initiativephasen. Retain Ilaris `system.ilarisTiming` controls and owner-turn display values.
3. Use tab names as top-level headings; `<legend>` only inside actual `<fieldset>` elements. Keep footer as Core's separate part and configure scrolling on content parts rather than moving submit markup into a tab.
4. Use `game.i18n` keys for the four German labels if feasible in current localization; otherwise centralize labels in one config object. Remove redundant `context.tab` assignments that `super` already performs.

## API Surface

- **Classes:** [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/classes/foundry.applications.api.HandlebarsApplicationMixin.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html).
- **Hooks:** None.
- **Utilities:** Existing submit path uses `foundry.utils.expandObject`; verify against [utils API](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api).

## Risks / Trade-offs

- [Core duration appears to control Ilaris] → Mark as non-mechanical for Ilaris in the fieldset and test separate values.
- [Changing tab order breaks Core context] → Compare inherited IDs and test all four tabs before/after save.
- [Footer scroll issue persists] → Verify actual window geometry, not DOM presence alone.

## Migration Plan

No migration; existing `duration.*` values remain. Rollback restores old config/templates, though it would again hide Core editing.

## Open Questions

Confirm the exact v14 Core input names and i18n keys during apply; the review establishes the intended fields, not all API signatures.

## Testing Strategy

Unit-test tab ID uniqueness/order and form update object with real class spies where feasible. E2E saves/reopens Ilaris and Core duration values, checks explanatory note and footer reachability in the standard world.
