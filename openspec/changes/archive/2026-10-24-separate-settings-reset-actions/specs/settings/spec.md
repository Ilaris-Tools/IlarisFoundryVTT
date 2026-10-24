## MODIFIED Requirements

### Requirement: Ilaris settings dialog

The system SHALL provide `IlarisSettingsDialog` through [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) and its Handlebars mixin with three tabs for configuring Ilaris system settings. Its global reset SHALL act only on settings exposed for editing to the current user in that dialog. It SHALL read their registered defaults and scopes from [ClientSettings.settings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) and [SettingConfig](https://foundryvtt.com/api/v14/interfaces/foundry.types.SettingConfig.html), require a [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) confirmation, and stage the result until Save. It SHALL NOT change Foundry core/module settings, hidden Ilaris state, or another user's client settings.

#### Scenario: Compendium tab selects packs

- **WHEN** the "Benutzte Kompendien" tab is viewed by a GM
- **THEN** the dialog SHALL display controls for selecting compendium packs for Fertigkeiten, Waffen, Talente, Manöver, Vorteile, Waffeneigenschaften, Abgeleitete Werte, and Kreaturen

#### Scenario: General tab shows editable settings

- **WHEN** the "Allgemein" tab is viewed
- **THEN** the dialog SHALL display the current user's editable local settings
- **AND** a GM SHALL additionally see the world-scoped controls, registries, and GM-only local LLM controls

#### Scenario: Automation tab configures behavior

- **WHEN** the "Automatisierung" tab is viewed by a GM
- **THEN** the dialog SHALL display toggles for `useSceneEnvironment` and `useTargetSelection`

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
