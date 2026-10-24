## Why

The settings dialog wastes horizontal space and the Active Effect modifier editor accepts opaque comma-separated selector strings. Authors cannot reliably discover valid skills, talents, or situation tags; the ordinary source and roll targets are also ambiguous.

## What Changes

- Expand the Automation and General settings rows so descriptions use the available tab width.
- Rename the displayed ordinary source to **Profan** while retaining the persisted `ordinary` value and existing stacking behavior.
- Explain the difference between a general Probe modifier and one limited to a selected Talent in the target labels and help text.
- Replace raw selector editing with searchable, validated selection from configured skill and talent packs and the existing situation registry. Support multiple choices and preserve legacy unknown values until deliberately removed.
- This modifies existing authoring UI behavior. It does not alter modifier resolution or persisted selector structure.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings`: Settings rows use available width without clipping controls or descriptions.
- `rule-aware-active-effect-modifiers`: Modifier source and target semantics are clear in the editor, and selectors can be selected safely from current catalogs.

## Impact

- UI and code: `scripts/settings/styles/settings.css`, `scripts/effects/ilaris-effect-config.js`, `scripts/effects/templates/ilaris-modifiers-tab.hbs`, `scripts/effects/styles/effects.css`, `scripts/effects/utils/ilaris-modifier-constants.js`, and a selector-options helper.
- Foundry API: [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex), [ClientSettings#get](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html#get) via `game.settings`, and `foundry.utils.expandObject`. No Hook events or new dependencies.
- Existing `system.ilarisModifiers[].selector` arrays, `ordinary` source values, and roll calculations remain compatible. Rollback is a code rollback; no data migration is required.

## Testing Impact

- New unit cases: selector catalog loading and normalization; unknown legacy values survive opening/saving; invalid new values are rejected; displayed labels do not change persisted source/targets.
- Existing unit cases: Active Effect form submission and tab order stay valid. Existing modifier resolver tests must continue passing without expectation changes.
- New E2E case: in one GM session in `ilaris-e2e-world-v14363-r1`, open a real Active Effect editor, select and remove multiple skill/talent/situation values, save and reopen, and verify visible chips and stored selectors. Inspect Automation and General tabs at their normal width. The case can reuse the existing E2E world/actor fixtures and needs no extra players.
- Existing E2E settings and effects cases should be regression-verified where applicable.

## Proposal Self-Review

Decision: PASS. Scope is limited to authoring and settings presentation. Affected `settings` and `rule-aware-active-effect-modifiers` requirements are named. API evidence is linked above and checked against the v14 API; no Hook signature is involved. Testing includes pure selector behavior and a real editor path. Migration/rollback is safe because stored arrays and source IDs are unchanged and unknown legacy selectors remain visible. UI ordering remains Details, Dauer, Modifikatoren, Änderungen; within each modifier card the existing phase/target/value/stacking/comparison order remains, followed by Fertigkeiten, Talente, Situation as validated pickers.
