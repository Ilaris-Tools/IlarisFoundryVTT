## ADDED Requirements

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
