## Why

Advanced rule compendiums are currently selected by default, so worlds receive their content without opting in. The release must explain how existing worlds retain saved selections and how to opt in or out.

## What Changes

- **BREAKING:** Remove `Ilaris.fertigkeiten-und-talente-advanced` from the default skill and talent selections and `Ilaris.zaubertricks-advanced` from the default talent selection. Preserve all other defaults and pack availability.
- Preserve explicitly saved world selections; do not migrate or overwrite them. An unset world setting uses the new default, and an explicitly confirmed global reset returns to the new defaults.
- Add a 14.3 Breaking Change notice with `Import erforderlich: Nein` to the release dialog source; explain which Advanced packs must be manually disabled in an existing saved selection and how to enable them when desired.

## Capabilities

### New Capabilities

- `advanced-compendium-defaults`: Opt-in defaults and release guidance for Advanced packs.

### Modified Capabilities

None.

## Impact

Changes registration defaults in `scripts/settings/configure-game-settings.js` and release content in `CHANGELOG.md` and generated release artifacts. Uses Foundry [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) `register` and `get`, plus existing Ilaris settings hooks `ilarisFertigkeitenPacksChanged` and `ilarisTalentePacksChanged`; no new hooks or utilities. No compendium source changes.

## Testing Impact

Unit-test actual registered defaults and reset behavior while preserving standard packs. Use an isolated Foundry world to verify default selection, saved Advanced selections, and user opt-in/out through the visible GM settings dialog, with exact restoration. Run changelog parser and generator tests, confirm the 14.3 warning and optional no-import marker, and use existing shared Foundry fixtures.

## Proposal Self-Review

PASS. Scope covers both Advanced packs and both applicable lists, retaining other defaults and saved world data. A new capability specifies settings and release communication. API evidence is linked, regression tests cover defaults and saved selections, rollback restores the old defaults without data migration, and UI order remains the existing compendium settings tab. Existing worlds with no saved value adopt the new default; reset deliberately uses new defaults.
