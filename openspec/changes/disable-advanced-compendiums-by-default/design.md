## Context

The world-scoped JSON settings `fertigkeitenPacks` and `talentePacks` provide fallback defaults. Existing persisted settings override these defaults; explicitly resetting settings uses registered defaults. `IlarisSettingsDialog` already displays and saves available packs, so no migration or UI redesign is needed.

## Decisions

Remove the two Advanced IDs only from registration defaults: skill defaults retain base skills and supernatural skills; talent defaults retain base skills/talents, liturgies and spells. Keep both Advanced compendiums available for explicit GM selection. Do not write to existing saved settings during initialization or upgrades. The 14.3 release notice explains that saved existing selections remain active and how to disable them in both relevant groups; new or unset settings use opt-in defaults, and global reset returns to these new defaults.

## API Surface

Use existing [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) `register`/`get`/`set` and existing `ilarisFertigkeitenPacksChanged` and `ilarisTalentePacksChanged` Ilaris hooks; no new API or helper. Check the [community wiki](https://foundryvtt.wiki/en/development/api) for applicable helpers. Release notice uses the existing changelog parser and generator.

## Testing Strategy

Assert exact default IDs and world scopes with actual registration. Verify GM settings UI and selected values in an isolated Foundry world: unconfigured defaults, saved old settings across reload, opting out/in, and preserving other selected custom packs. Restore exact settings. Test generated 14.3 notice and no-import metadata. Preserve existing tests and update expected defaults only when required by this intentional change.

## Risks and rollback

Changing registered defaults also affects existing worlds without explicitly saved values and explicit settings resets; communicate both. Rollback restores earlier defaults without modifying stored world settings. No source compendiums are modified. Existing settings UI layout and ordering remain unchanged.
