## Why

Existing worlds can retain older or customized `damageTypes` and `sideEffectDefinitions` settings even though the code defines six default side effects and elemental bindings. The current action only fills missing bindings; a GM needs a clearly explained, scoped way to restore the six defaults without resetting unrelated settings or deleting custom entries.

## What Changes

- Add a GM-only **Standard-Nebeneffekte und Zuordnungen zurücksetzen** action in the General settings tab. A confirmation dialog explains exactly what will be replaced and what will be preserved.
- After confirmation, restore the six built-in side-effect definitions by stable ID and reset the side-effect ID and check-attribute override on each _existing_ built-in elemental damage type to its default. Preserve custom side-effect definitions, custom damage types, other damage-type behavior flags, and unrelated settings. Do not recreate a built-in damage type that a GM removed.
- Apply the reset to the settings dialog's working copy only. Closing the settings dialog without saving discards it; saving persists the registries through the existing settings flow. Cancelling the confirmation changes nothing.
- Keep the existing **Fehlende Standard-Nebeneffekte ergänzen** action for non-destructive repair. The new reset action adds a separate, explicitly confirmed choice. This is additive settings UI behavior; no stored setting schema or runtime effect behavior changes.

## Capabilities

### New Capabilities

- `default-side-effect-reset`: Confirmed, scoped restoration of built-in side-effect definitions and elemental damage-type bindings in existing worlds.

### Modified Capabilities

None. The existing `configurable-damage-types` defaults and the completed `configure-side-effect-definitions` change remain the source of truth; this change adds a deliberate reset workflow around them.

## Impact

- Settings UI and pure data helpers in `scripts/settings/`, the General-settings Handlebars template, `docs/einstellungen.md`, settings unit tests, and `e2e/cases/e2e-031-damage-type-settings/`.
- Foundry v14 APIs used: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) (existing settings dialog render), [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) (confirmation), [ClientSettings.get/set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) (existing world setting load/save), and [renderTemplate](https://foundryvtt.com/api/functions/foundry.applications.handlebars.renderTemplate.html) (confirmation content). No Hook event or `foundry.utils.*` utility is required by the proposed flat-array transformation.
- Depends on the already implemented `configure-side-effect-definitions` change and uses its stable IDs and current default registries.

## Testing Impact

- New unit scenarios: modified or missing built-in definitions and mappings return to defaults; custom definitions/types and unrelated behavior flags remain unchanged; removed built-in damage types stay removed; duplicate-label conflicts block the reset without partial changes; the reset is idempotent and does not mutate input arrays.
- Update existing `scripts/settings/_spec/side-effect-definitions.spec.js` and `damage-types.spec.js` only for the intentional new reset behavior; retain regression coverage of the separate missing-binding repair action.
- Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts`: cancel confirmation, confirm and inspect the unsaved preview, close without saving, then confirm/save/reopen. Verify FEUER and another elemental type, custom entries, and unchanged non-elemental flags.
- E2E environment: one GM in `ilaris-e2e-world-v14363-r1`. Snapshot and restore both world settings in `finally`; reuse the existing settings fixture and `e2e/shared/` isolation helper rather than introducing a second cleanup path. No compendium data changes.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the six stable built-in definitions and six existing elemental damage types. The new `default-side-effect-reset` requirement covers confirmation, cancellation, preservation, preview/save, and idempotence; existing defaults and runtime behavior remain authoritative. Foundry v14 API evidence for `DialogV2.confirm`, `ClientSettings`, and `renderTemplate` is linked above; implementation tasks will recheck signatures and the community wiki. Unit and E2E coverage, world-state restoration, migration (opt-in, no automatic rewrite), and rollback (cancel or close before saving; restore prior world settings after saving) are specified. UI order: the scoped reset sits with the side-effect/damage-type controls in General settings, and its confirmation precedes any working-copy change. Note: this proposal depends on the completed but still active `configure-side-effect-definitions` change; sync/archive order must be checked before final integration.
