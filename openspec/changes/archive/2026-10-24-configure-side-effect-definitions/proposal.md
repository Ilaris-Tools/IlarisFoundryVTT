## Why

Damage types currently accept arbitrary side-effect text even though the runtime recognizes only technical IDs. Entering the visible name `Nachbrennen` therefore silently disables the effect. The spell editor also shows a fixed list unrelated to world settings, while older world registries may lack the newer default mappings.

## What Changes

- Add a world-scoped registry of side-effect definitions with stable ID, German label, default check attribute, and one of the six implemented behaviors. GMs may configure definitions without adding new runtime mechanics.
- Replace the damage-type side-effect free-text field with searchable, validated completion that displays the label and stores the ID. Unknown existing IDs remain visible for deliberate repair.
- Derive the Pre-Effect `Nebeneffekte` choices and eligible associated damage types from the configured registry. Retain existing authored IDs during editing.
- Add a non-destructive way to restore missing default elemental mappings in older worlds while preserving intentional mappings and custom damage types.
- Validate new damage-type keys as stable technical identifiers; preserve the existing underscore-bearing defaults.

This modifies existing settings and editor behavior. It does not remove stored mappings automatically or add a seventh mechanical outcome.

## Capabilities

### New Capabilities

- `configurable-side-effects`: World definitions, validated selection, and compatibility of stored side-effect IDs.

### Modified Capabilities

- `elemental-side-effects`: Resolve configured IDs through their selected implemented behavior and configured fallback attribute.
- `configurable-damage-types`: Damage-type editor validation, explicit legacy repair, and valid side-effect bindings.

## Impact

- `scripts/settings/`, `scripts/effects/elemental-side-effects.js`, and the Pre-Effect item editor/template.
- Foundry APIs: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [CompendiumCollection.getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex), and [Handlebars renderTemplate](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html). No new Hook event is required. No `foundry.utils.*` helper is required for the flat registry data.

## Testing Impact

- Add unit coverage for registry validation, label-to-ID resolution, legacy unknown IDs, non-destructive default repair, and runtime dispatch of a custom definition mapped to a supported behavior.
- Update existing damage-type and elemental-side-effect tests only where UI semantics intentionally change; retain default behavior and threshold checks.
- Extend `e2e-031-damage-type-settings` and `e2e-027-pre-effect-sheet-config` for visible selection, persistence, invalid input, and mapped choices. Run elemental effect regression E2E.
- E2E context: one GM in `ilaris-e2e-world-v14363-r1`; snapshot and restore both world settings. Reuse existing settings/item-sheet fixture helpers where practical.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to the six existing mechanical behaviors and their configuration. All affected requirements are named above. Foundry v14 DialogV2 input and ClientSettings interfaces have been checked against official API documentation; the community wiki helper guidance will be checked during implementation. Unit and E2E impact is explicit. Migration uses an opt-in repair command and does not overwrite saved world choices; rollback restores the saved registry and damage-type JSON. UI order: side-effect registry appears before damage types in General settings; the damage-type editor shows behavior flags, then side-effect completion, then check attribute; the Pre-Effect section keeps its current position and changes its heading/choices. Note: runtime screenshot and legacy-world data still require verification before completion.
