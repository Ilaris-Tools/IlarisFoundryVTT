## Context

`DEFAULT_SIDE_EFFECT_DEFINITIONS` defines six stable effects and `DEFAULT_DAMAGE_TYPES` binds the six elemental types to them. Both are world settings, so saved world arrays continue to override source defaults. The General settings tab has an opt-in action that fills only empty elemental bindings, plus a global reset that changes unrelated settings. This proposal adds a distinct, confirmed reset for the six built-in definitions and their elemental bindings.

## Goals / Non-Goals

**Goals:** Restore the six built-in definitions and bindings from their existing source defaults; explain the exact scope before changing the dialog state; preserve custom entries and other damage behavior; let the GM review and cancel before saving.

**Non-Goals:** Automatic migration on world load, new side-effect mechanics, resetting all damage types, recreating deleted damage types, rewriting authored Pre-Effects, or changing the global settings reset.

## Decisions

1. Add a second action beside **Fehlende Standard-Nebeneffekte ergänzen**. Label it **Standard-Nebeneffekte und Zuordnungen zurücksetzen** so the additive repair and reset of the six built-ins remain distinguishable. Use a dedicated Handlebars confirmation template. Suggested copy: “Die sechs Standard-Nebeneffekte werden auf Namen, Prüfattribut und Wirkung zurückgesetzt. Bei vorhandenen Standard-Schadensarten werden diese Zuordnungen wiederhergestellt: [list generated from defaults and current entries]. Eigene Nebeneffekte und Schadensarten, andere Eigenschaften der Schadensarten und übrige Einstellungen bleiben erhalten. Entfernte Standard-Schadensarten werden nicht neu angelegt. Zauber und eigene Schadensarten, die einen Standard-Nebeneffekt verwenden, nutzen danach wieder dessen Standarddefinition. Die Änderungen gelten erst, wenn du **Einstellungen speichern** wählst.” Buttons: **Abbrechen** and **Standards zurücksetzen**. The displayed mapping list comes from the default constants, not duplicate template literals. A cancelled or closed confirmation does not change the working copy. Alternative: using the global reset would affect unrelated settings.
2. Reuse `DEFAULT_SIDE_EFFECT_DEFINITIONS` and `DEFAULT_DAMAGE_TYPES`, not a third hand-maintained list. A pure helper returns _new_ definition and damage-type arrays. For each built-in definition ID, replace its full definition in place or append it if missing. Preserve every non-built-in definition and its relative order. For each existing built-in elemental damage-type key, overwrite only `behavior.elementalSideEffect` and `behavior.elementalSideEffectAttribute`; preserve label, other behavior flags, and all custom/non-elemental entries. Missing built-in damage-type entries remain missing. Alternative: serializing the complete default arrays would delete custom entries and unrelated changes.
3. Before assigning either working array, validate the combined definitions with the existing registry validator. A custom definition can have the display label of a missing or renamed built-in definition; restoring that default would produce a duplicate label. In that case, show a German error identifying the conflict and leave both working arrays unchanged. Do not rename or delete the custom entry automatically. Repeated reset on valid state is idempotent.
4. The action updates only `IlarisSettingsDialog`'s working arrays and renders the preview. It does not call `ClientSettings.set` itself. The existing Save flow persists both registries; closing without saving discards the reset. This matches the current missing-binding action and avoids a second persistence path.

## API Surface

- Uses the existing [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) settings dialog render lifecycle.
- Uses [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) with a German confirmation, explicit cancel action, and `rejectClose: false`; its boolean result gates the pure reset.
- Uses [renderTemplate](https://foundryvtt.com/api/functions/foundry.applications.handlebars.renderTemplate.html) for the confirmation content, following the repository's presentation-in-templates rule.
- The existing Save flow uses [ClientSettings.get/set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) for the two world-scoped JSON settings. The reset handler does not add direct writes.
- Hooks listened to or triggered: none. `foundry.utils.*` helpers relied upon: none; the arrays are shallow records and only selected fields are copied. The [community wiki API guide](https://foundryvtt.wiki/en/development/api) was checked for helper guidance; implementation tasks will recheck whether a documented helper is preferable.

## Testing Strategy

- Pure-function Jest tests in `scripts/settings/_spec/side-effect-definitions.spec.js` or `damage-types.spec.js`: modified/missing defaults, preserved custom entries and behavior flags, removed damage type, duplicate-label rejection with unchanged inputs, and idempotence. Use real module imports, not mocks of system internals.
- Extend `e2e-031-damage-type-settings` with a GM scenario that stages changed defaults and custom entries; verify cancellation, confirmation text, unsaved preview, close without save, then save/reopen. Check both settings and visible rows. Retain the existing additive-repair test as a regression.
- Run the affected settings E2E, `npm test`, `npm run lint`, and OpenSpec validation after implementation. Snapshot and restore both world settings using the existing fixture path. No compendium packing is needed because `_source/` data is untouched.

## Risks / Trade-offs

- Custom label collides with restored default → reject the reset with an actionable error before changing either working array.
- A GM deliberately unbound an elemental type → confirmation explicitly says that an existing built-in elemental mapping, including an empty one, will return to its default.
- Multiple world settings are saved sequentially by the existing flow → keep the reset staged until Save and preserve the existing settings restoration path for tests and rollback.
- A built-in elemental damage type was removed intentionally → do not recreate it, preventing a surprising new damage option.

## Migration Plan

No automatic migration. GMs may invoke the scoped reset in existing worlds and inspect the two lists before saving. Cancel or close before Save to discard staged changes. After Save, rollback by restoring the two prior world-setting JSON values through normal settings management or backup; no item or compendium documents are modified.

## Open Questions

None for implementation. The confirmation must accurately describe the exact scoped behavior above.
