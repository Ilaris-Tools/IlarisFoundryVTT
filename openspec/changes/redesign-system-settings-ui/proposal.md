## Why

The settings view makes 14 damage types hard to compare: behavior wraps across columns and elemental effects are absent. [Review H1–H9](../../../docs/develop/ui-review/index.md), [mockup 06](../../../docs/develop/ui-review/mockups/06-settings-damage-types.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#6--schadenstypen) define a readable registry and better setting rows.

## What Changes

- Modify the damage-type list with five headings: `Anzeigename`, `Wirkung`, `Elementarer Nebeneffekt`, `Schlüssel`, `Aktionen`; show all configured entries, including the 14 defaults, with separate behavior chips and localized side-effect name/check attribute.
- Put display names ahead of technical keys, use `data-tooltip` on icon actions, keep setting controls close to labels, remove inline widths, and maintain tab labels from one source.
- Keep the three tabs shown in the mockup and make the two-setting automation tab intentional with a short introductory hint and compact, grouped controls. Use Foundry's active theme colors for readable damage-type headings; preserve setting keys and CRUD semantics.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `configurable-damage-types`: Add registry-list presentation requirements.
- `settings`: Add setting-row and tab-label presentation requirements.

## Impact

`scripts/settings/templates/ilaris-settings_*.hbs`, `scripts/settings/ilaris-settings.dialog.js`, `scripts/settings/styles/settings.css`, and side-effect label mapping in `scripts/effects/elemental-side-effects.js`. The contrast follow-up also scopes two leaked actor-table row selectors in `scripts/actors/styles/sidebar.css`. Foundry API: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). No new Hooks or required `foundry.utils.*` helper.

## Testing Impact

Unit: extend `scripts/settings/_spec/damage-types.spec.js` for labels/side-effect summaries without changing registry keys. E2E: extend `e2e-031-damage-type-settings` to show all defaults, inspect six elemental labels, edit/save/reopen one type, and verify tab navigation/other settings persist. One GM in `ilaris-e2e-world-v14363-r1`; restore world settings after test. Reuse settings fixture.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Settings information architecture and list representation; no registry schema or defaults change.
- **Affected requirements:** Adds UI requirements to `configurable-damage-types` and `settings`.
- **API evidence:** Current registry and templates inspected; apply verifies v14 settings/dialog API and wiki helpers.
- **Testing impact:** Tests verify registry save/reopen and other setting values, not only chips.
- **Migration/rollback:** No migration; setting keys and values remain. Revert UI/context only.
- **UI ordering:** Display name first, technical key fourth; retain the three existing tabs and group the two automation controls under a short explanation. Mockup 06 governs structural acceptance.
- **2026-10-11 contrast follow-up:** A real dark-theme screenshot showed pale heading text on a pale header. The correction remains inside the settings presentation scope, uses verified Foundry theme colors, adds a rendered contrast check, and changes no setting data or UI ordering. Decision remains `PASS_WITH_NOTES`.
