## Why

The side-effect editor calls its selection **Wirkung**, but its six options repeat the names of the default side effects. When authoring a custom side effect, choosing **Nachbrennen** does not explain which rule consequence is being selected. GMs need to see the implemented consequence before assigning a name and check attribute.

## What Changes

- Replace the six visible `behaviorKind` names in the side-effect editor with concise German descriptions of their rule outcomes. Rename the field **Regelwirkung** and display the same descriptions in the side-effect settings list.
- State marker-only and GM-managed limits where relevant. Do not put a fixed check attribute or difficulty into an outcome description: the check is configured separately and can depend on the triggering source.
- Retain every stored `behaviorKind` value, side-effect ID, definition label, check attribute, runtime dispatch, and existing world setting. This modifies existing presentation only; it adds no mechanic, setting, or migration.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `configurable-side-effects`: The GM-facing editor and settings list must identify the actual rule consequence of each supported behavior kind while continuing to store its stable technical value.

## Impact

- `scripts/settings/side-effect-definitions.js`, `scripts/settings/ilaris-settings.dialog.js`, the side-effect editor and General-settings Handlebars templates, and settings CSS if the longer list values need layout support; `docs/einstellungen.md` and settings tests.
- Foundry v14 APIs used on the existing UI path: [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), and [Handlebars renderTemplate](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html). Existing [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) persistence remains unchanged. Hook events touched: none. `foundry.utils.*` helpers required: none.
- Depends on the implemented but still active `configure-side-effect-definitions` change, whose `configurable-side-effects` delta has not yet been synced to main specs. Sync that capability before this delta during integration.

## Testing Impact

- Add unit assertions in `scripts/settings/_spec/side-effect-definitions.spec.js` that all six stable `behaviorKind` values map to distinct, accurate outcome descriptions and that stored definitions still validate and serialize without a new field.
- Extend `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts` to inspect the add/edit dropdown and list, choose an outcome by its visible text, save and reopen a custom definition, and verify the stored technical `behaviorKind`. Preserve its current custom-definition and repair regression coverage.
- E2E uses one GM in `ilaris-e2e-world-v14363-r1`; snapshot and restore `sideEffectDefinitions` and any other settings the case changes with the existing fixture helpers. No compendium data or new shared E2E helper is expected.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is presentation-only and modifies the existing `configurable-side-effects` UI requirement; the original capability delta remains active and must be synced first. The Foundry v14 API surfaces are linked above, and no Hook or `foundry.utils.*` behavior is added. Unit and E2E coverage checks visible wording, stable stored values, and save/reopen behavior. Migration is unnecessary because the JSON schema and IDs do not change; rollback is a UI-code revert. UI ordering remains Key, Anzeigename, Regelwirkung, Standard-Prüfattribut in the editor and Anzeigename, Regelwirkung, Prüfattribut, Key, Aktionen in the list. Longer descriptions must remain readable at the current dialog width without hiding edit controls.
