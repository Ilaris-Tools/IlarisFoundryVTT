## Purpose

System settings management via IlarisSettingsDialog (AppV2) with compendium, general, and automation tabs.

## Requirements

### Requirement: Ilaris settings dialog

The system SHALL provide `IlarisSettingsDialog` through [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) and its Handlebars mixin with three tabs for configuring Ilaris system settings. Its global reset SHALL act only on settings exposed for editing to the current user in that dialog. It SHALL read their registered defaults and scopes from [ClientSettings.settings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) and [SettingConfig](https://foundryvtt.com/api/v14/interfaces/foundry.types.SettingConfig.html), require a [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) confirmation, and stage the result until Save. It SHALL NOT change Foundry core/module settings, hidden Ilaris state, or another user's client settings.

#### Scenario: Compendium tab selects packs

- **WHEN** the "Benutzte Kompendien" tab is viewed by a GM
- **THEN** the dialog SHALL display controls for selecting compendium packs for Fertigkeiten, Waffen, Talente, Manöver, Vorteile, Waffeneigenschaften, Abgeleitete Werte, and Kreaturen

#### Scenario: Automation tab configures behavior

- **WHEN** the "Automatisierung" tab is viewed by a GM
- **THEN** the dialog SHALL display toggles for `useSceneEnvironment` and `useTargetSelection`

#### Scenario: General tab shows editable settings

- **WHEN** the "Allgemein" tab is viewed
- **THEN** the dialog SHALL display the current user's editable local settings
- **AND** a GM SHALL additionally see the world-scoped controls, registries, and GM-only local LLM controls

#### Scenario: Save persists all staged settings

- **WHEN** the save button (`data-action="saveSettings"`) is clicked
- **THEN** the permitted edited and reset draft values across all tabs SHALL persist through [ClientSettings.set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html)
- **AND** settings requiring reload SHALL follow the existing reload behavior

#### Scenario: GM stages a global reset

- **WHEN** a GM confirms **Alle Ilaris-Einstellungen zurücksetzen**
- **THEN** every world-scoped and GM-editable setting in this dialog, including pack selections, automation, and the two complete registries, SHALL show its registered default in the dialog draft
- **AND** only that GM's own editable client settings, including local LLM values, SHALL show their registered defaults
- **AND** the confirmation SHALL explain that custom registry entries will be removed on Save

#### Scenario: Player stages a global reset

- **WHEN** a player confirms **Meine Ilaris-Einstellungen zurücksetzen**
- **THEN** only that player's visible, editable client settings SHALL show their registered defaults in the dialog draft
- **AND** world settings, GM-only client settings, hidden state, and other users' client settings SHALL remain unchanged
- **AND** neither reset nor Save SHALL submit world-scoped values on behalf of the player

#### Scenario: Reset is cancelled or the settings dialog closes

- **WHEN** the confirmation is cancelled or closed, or the settings dialog is closed after confirmation without Save
- **THEN** no reset value SHALL be written through [ClientSettings.set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html)

#### Scenario: User edits a value after confirming reset

- **WHEN** a user changes an editable control after staging global defaults and then saves
- **THEN** the later manual choice SHALL take precedence over the staged default

#### Scenario: Hidden settings are excluded

- **WHEN** a GM or player stages and saves a global reset
- **THEN** hidden migration or acknowledgement settings, including `worldSchemaVersion` and `lastSeenBreakingChangesVersion`, SHALL remain unchanged

### Requirement: World configures the concentration check

The system SHALL provide a GM-editable world-scoped concentration check setting in the existing Ilaris General settings dialog. It SHALL offer the standard Willenskraft option and selectable profane skills and talents from configured compendiums, identifying the kind and name of each selection. It SHALL persist selections by stable compendium identity using the [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) API and [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) entries. A missing saved entry SHALL remain visible as unavailable until explicitly changed. Existing settings permission, save and reset behavior SHALL apply.

#### Scenario: Default and reset

- **WHEN** an existing world has no alternative or the GM resets the setting to its default
- **THEN** the setting SHALL select the standard Willenskraft concentration check

#### Scenario: GM selects an alternative

- **WHEN** the GM selects a skill or talent and saves settings
- **THEN** the same selection SHALL be shown after reopening the dialog and SHALL apply world-wide

#### Scenario: Player cannot change world setting

- **WHEN** a player opens the settings dialog or resets the settings available to them
- **THEN** the concentration setting SHALL not be editable or reset by that player

#### Scenario: Configured entry becomes unavailable

- **WHEN** a previously selected compendium entry can no longer be resolved
- **THEN** the dialog SHALL display its unavailable state without silently replacing it

### Requirement: Creature Actor compendium group

The Ilaris settings dialog SHALL add a creature compendium group to the existing "Benutzte Kompendien" tab. The group SHALL list packs whose indexes contain Actor entries with `type: "kreatur"`, use the `kreaturenPacks` setting for selection, and preserve the existing GM-only save and reset behavior.

#### Scenario: Creature group is visible to the GM

- **WHEN** a GM opens the compendium settings tab
- **THEN** a "Kreaturen Kompendien" group SHALL show all eligible Actor packs
- **AND** each entry SHALL expose its pack collection identifier and selected state

#### Scenario: Creature group is hidden from non-GMs

- **WHEN** a non-GM opens the settings dialog
- **THEN** they SHALL not be able to edit creature pack checkboxes
- **AND** the existing GM-only settings notice SHALL remain available

#### Scenario: Creature group saves through the shared handler

- **WHEN** the GM saves the compendium settings
- **THEN** the selected creature pack identifiers SHALL be serialized and written through `game.settings.set`
- **AND** the other compendium groups SHALL retain their current selections

### Requirement: Weapon-damage roll expansion setting

The system SHALL register a GM-managed, world-scoped boolean setting that controls whether `WEAPON_DAMAGE` multiplier modifications expand the base weapon formula before it is rolled. The setting SHALL be registered through [`foundry.helpers.ClientSettings`](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) with `config: false`, SHALL default to disabled, and SHALL be managed exclusively through `IlarisSettingsDialog`.

#### Scenario: Default preserves result multiplication

- **WHEN** a world has not enabled the weapon-damage roll expansion setting
- **THEN** the setting value SHALL be `false`
- **AND** weapon-damage multiplier behavior SHALL retain the current result-multiplication convention

#### Scenario: GM enables setting in Allgemein tab

- **WHEN** a GM enables the weapon-damage roll expansion setting in the Allgemein tab and saves Ilaris settings
- **THEN** the system SHALL persist the enabled value through `game.settings.set`
- **AND** all users in the world SHALL read the same setting value through `game.settings.get`

#### Scenario: Reset restores default

- **WHEN** a GM resets Ilaris settings
- **THEN** the weapon-damage roll expansion setting SHALL be restored to `false`

### Requirement: Registered game settings

The system SHALL register all game settings via `registerIlarisGameSettings()` with `config: false` (managed exclusively through IlarisSettingsDialog).

#### Scenario: Settings registered without Foundry UI

- **WHEN** `registerIlarisGameSettings()` runs on init
- **THEN** all settings SHALL be registered with `config: false` in Foundry's game settings

### Requirement: Setting name constants

The system SHALL define all setting name strings as constants in `configure-game-settings.model.js`.

#### Scenario: Setting name used from constant

- **WHEN** any code reads or writes a system setting
- **THEN** it SHALL use the constant from `configure-game-settings.model.js` rather than a string literal

### Requirement: World configures supernatural effect stacking

`registerIlarisGameSettings()` SHALL register the world-scoped `supernaturalEffectStacking` setting through [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), managed through IlarisSettingsDialog and named through central constants. It SHALL offer `ilaris` as default and `foundry` as alternative. Its German text SHALL explain that `ilaris` retains effects and compares matching supernatural components solely by the world policy, while `foundry` adds distinct effects and replaces earlier ActiveEffects from the same supernatural source on recast. Neither editor SHALL expose a second per-modifier stacking policy.

#### Scenario: Default follows the Ilaris rule

- **WHEN** a world has no saved stacking value
- **THEN** the resolver SHALL use Ilaris mode, including for effects with legacy local flags
- **AND** same-spell recast SHALL retain the existing effect document.

#### Scenario: GM selects Foundry behavior

- **WHEN** a GM saves `foundry`
- **THEN** subsequent resolution SHALL add distinct matching effects normally
- **AND** recasting a spell or liturgy SHALL replace all earlier ActiveEffects from the same supernatural source
- **AND** the setting SHALL persist with world scope.

### Requirement: System settings use clear label-control rows and one tab caption source

The [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) settings dialog SHALL place controls beside their labels within a bounded row, avoid inline width styling for LLM controls, and derive each displayed tab caption from one source. It SHALL retain the existing three tabs, with an introductory hint and compact group for the two automation settings, preserving their setting keys and values.

#### Scenario: GM navigates and saves settings

- **WHEN** a GM opens the settings dialog, visits the general and automation controls, changes a value, saves and reopens
- **THEN** each tab SHALL have one consistent caption, each control SHALL remain associated with its label, and the changed setting SHALL persist

### Requirement: Settings tabs use available horizontal space

The Automation and General tabs in `IlarisSettingsDialog` SHALL allow labels and descriptions to use the available tab width while retaining visible, aligned controls and responsive narrow layouts.

#### Scenario: Wide settings dialog

- **WHEN** a GM views Automation or General settings in the normal dialog width
- **THEN** each row's descriptive text SHALL use the available content width without a large unused column
- **AND** its control SHALL remain fully visible and aligned

#### Scenario: Narrow settings dialog

- **WHEN** the settings content width is narrow
- **THEN** labels, descriptions, and controls SHALL remain readable without horizontal clipping

### Requirement: Major release announcement setting

The system SHALL register `lastAnnouncedMajorRelease` as a non-configurable string game setting with an empty default, and all reads and writes SHALL use a constant from `configure-game-settings.model.js`.

#### Scenario: Setting registered with empty default

- **WHEN** `registerIlarisGameSettings()` runs on init
- **THEN** `lastAnnouncedMajorRelease` SHALL be registered with `config: false` and default `""`

#### Scenario: Announcement state uses constant

- **WHEN** the major-release announcement flow reads or writes its state
- **THEN** it SHALL use the centralized setting-name constant rather than a string literal

#### Scenario: Existing acknowledgement setting remains independent

- **WHEN** the breaking-change dialog acknowledges a release
- **THEN** only `lastSeenBreakingChangesVersion` SHALL be updated and `lastAnnouncedMajorRelease` SHALL remain unchanged

## Data Model

### Settings

| Setting                          | Type    | Default                | Description                                                         |
| -------------------------------- | ------- | ---------------------- | ------------------------------------------------------------------- |
| `weaponSpaceRequirement`         | Boolean | true                   | Whether weapons require hand slots                                  |
| `realFumbleCrits`                | Boolean | false                  | Use "real" crit/fumble rules (nat 20 must succeed, nat 1 must fail) |
| `renameTriumphWithCrit`          | Boolean | false                  | Rename "Triumph" to "Crit" in UI                                    |
| `restrictEnergyCostSetting`      | Boolean | false                  | Prevent casting without sufficient energy                           |
| `hideSyncKampfstileButton`       | Boolean | false                  | Hide the sync combat styles button                                  |
| `enableTabbingCharacterSheet`    | Boolean | false                  | Enable tab navigation on character sheets                           |
| `hexTokenShapes`                 | Boolean | false                  | Use hex-shaped tokens                                               |
| `defaultRangedDodgeTalent`       | String  | "Akrobatik"            | Default dodge talent for ranged attacks                             |
| `lepSystem`                      | Boolean | false                  | Use LEP (life points) system                                        |
| `expandWeaponDamageMultipliers`  | Boolean | false                  | Expand `WEAPON_DAMAGE` multiplier formulas before rolling           |
| `lastSeenBreakingChangesVersion` | String  | ""                     | Last version for which breaking changes were acknowledged           |
| `lastAnnouncedMajorRelease`      | String  | ""                     | Last Foundry-major release announced in world chat                  |
| `useSceneEnvironment`            | Boolean | true                   | Apply scene environment modifiers to ranged attacks                 |
| `useTargetSelection`             | Boolean | true                   | Show target selection dialog in combat                              |
| `kreaturenPacks`                 | String  | `["Ilaris.kreaturen"]` | Selected creature Actor compendium packs                            |
| Plus 7 compendium pack settings  | String  | (pack keys)            | Selected compendium packs for each other item category              |

## Cross-References

- [combat](../combat/spec.md) — `useSceneEnvironment` and `useTargetSelection` affect combat dialog behavior
- [dice](../dice/spec.md) — `realFumbleCrits` affects crit/fumble evaluation
- [release](../release/spec.md) — `lastSeenBreakingChangesVersion` drives the changelog notification
