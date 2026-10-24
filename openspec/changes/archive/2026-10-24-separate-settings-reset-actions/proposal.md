## Why

The current global reset writes a hard-coded list immediately, while the existing scoped action combines side-effect definitions with elemental mappings and does not restore deleted damage types. GMs and players need reset actions whose scope matches what they can edit in the Ilaris settings dialog and whose consequences are clear before Save.

## What Changes

- **Modifies existing behavior:** Replace the immediate global reset with a confirmed, staged reset of all Ilaris settings the current user can edit in this dialog. A GM stages world settings and their own client settings; a player stages only their own visible client settings. The global reset replaces custom side-effect and damage-type registries with their registered defaults. It never resets internal state or another user's client preferences.
- **Modifies existing behavior:** Replace the combined side-effect/mapping reset and the misleading missing-binding action with two actions in each registry: **Standard-Nebeneffekte zurücksetzen** / **Fehlende Standard-Nebeneffekte wiederherstellen**, and **Standard-Schadensarten zurücksetzen** / **Fehlende Standard-Schadensarten wiederherstellen**. Reset changes every field of an existing built-in entry identified by its stable ID/key while retaining custom entries and leaving deleted defaults deleted. Restore adds only missing built-ins and leaves all existing entries unchanged.
- **Adds explicit warning behavior:** A damage-type reset or restore may leave a default mapping that refers to a missing standard side-effect definition. The confirmation identifies each affected damage type and missing side effect, explains that the mapping cannot work until the side effect is restored, and still allows the action. It does not silently reset or recreate the side-effect definition.
- All actions show a German confirmation and update only the settings dialog's working state. Closing without **Einstellungen speichern** discards changes; Save persists them through the existing setting path. The four registry actions are GM-only. No stored setting schema, runtime damage rule, compendium data, or authored Pre-Effect changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings`: Define the role-aware global reset, its editable-setting boundary, confirmation, staging, and Save behavior.
- `configurable-side-effects`: Add separate reset-existing and restore-missing actions for built-in side-effect definitions.
- `configurable-damage-types`: Add separate reset-existing and restore-missing actions for built-in damage types, including full default fields and dependency warnings.
- `default-side-effect-reset`: Replace the combined reset and missing-binding repair requirements from the still-active earlier change with the new independent action contract.

## Impact

- Expected implementation areas: `scripts/settings/ilaris-settings.dialog.js`, `configure-game-settings.js`, `default-side-effect-reset.js`, `side-effect-definitions.js`, `damage-types.js`, their Handlebars templates and feature CSS if needed, `docs/einstellungen.md`, settings unit tests, and settings E2E cases.
- Existing Foundry v14 surfaces: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) with the current Handlebars mixin, [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ClientSettings.register/get/set and `settings` metadata](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [SettingConfig `scope` and `default`](https://foundryvtt.com/api/v14/interfaces/foundry.types.SettingConfig.html), and [renderTemplate](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html). Hook events touched: none. `foundry.utils.*` usage is undecided pending the design's helper check; no new API abstraction is required.
- The still-active `configure-side-effect-definitions`, `reset-default-side-effects-and-mappings`, and `describe-side-effect-rule-outcomes` changes must be reconciled in dependency order when syncing specs. The new delta supersedes the earlier combined reset behavior; it does not implement it again in parallel.

## Testing Impact

- New pure-function unit scenarios: reset existing built-ins by stable ID/key; restore missing built-ins without changing present entries; retain custom definitions/types and order; full damage-type behavior restoration; repeated actions are idempotent; unresolved side-effect dependencies produce accurate warning data without blocking the damage-type action.
- Existing tests to update only for intentional changes: `scripts/settings/_spec/side-effect-definitions.spec.js`, `damage-types.spec.js`, `creature-packs-setting.spec.js`, and `weapon-damage-roll-setting.spec.js`. Preserve unrelated CRUD and damage behavior assertions.
- New E2E scenarios in or beside `e2e/cases/e2e-031-damage-type-settings/e2e-031-damage-type-settings.spec.ts`: all four registry buttons, confirmation/cancel/close, staged preview, Save/reopen, missing-dependency warning, and global reset as GM and player. Recheck the existing custom-definition and missing-binding cases after replacing the old actions.
- E2E environment: `ilaris-e2e-world-v14363-r1` with one free GM and one player account, deterministic setting snapshots/restoration for world and each test client's settings, and no dependence on previous test order. Promote a shared settings snapshot/restore helper to `e2e/shared/` only if multiple cases need the same behavior.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to settings editable in the Ilaris dialog and four registry reset/restore actions; it intentionally replaces the older combined reset and empty-mapping repair. The `settings`, `configurable-side-effects`, `configurable-damage-types`, and `default-side-effect-reset` deltas cover every changed requirement, including player permissions and an allowed but explicitly warned unresolved mapping. Foundry v14 API evidence is linked for `ApplicationV2`, `DialogV2.confirm`, `ClientSettings`, `SettingConfig`, and `renderTemplate`; no Hook is touched, and `foundry.utils.deepClone` remains a documented candidate to verify during Apply. Dedicated unit and GM/player E2E work covers changed behavior without discarding unrelated regression checks. No data migration occurs; confirmations and Save control persistence, while rollback after a saved global reset requires a world backup for removed custom registry entries. UI ordering is explicit: Nebeneffekte and Schadensarten each show Add, Reset present, Restore missing; the footer shows Global Reset before Save. Notes for Apply: audit every editable setting against its registered default, verify the dialog draft across tabs, and reconcile the still-active predecessor deltas before spec sync.
