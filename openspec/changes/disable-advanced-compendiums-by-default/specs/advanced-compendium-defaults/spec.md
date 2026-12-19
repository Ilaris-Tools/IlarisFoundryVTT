## ADDED Requirements

### Requirement: Advanced compendiums are opt-in defaults

The system SHALL register [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) world defaults without Advanced compendiums, while keeping them selectable and preserving explicitly stored selections.

#### Scenario: An unconfigured world

- **WHEN** a world has not saved skill or talent compendium selections
- **THEN** Fertigkeiten und Talente (ADVANCED) SHALL be absent from both defaults and Zaubertricks (ADVANCED) SHALL be absent from the talent default
- **AND** existing non-Advanced default packs SHALL remain selected

#### Scenario: Existing saved selection

- **WHEN** an existing world has explicitly saved Advanced and custom compendiums
- **THEN** upgrading SHALL NOT change that selection
- **AND** the GM SHALL be able to deselect or reselect Advanced packs

#### Scenario: Explicit settings reset

- **WHEN** a GM confirms and saves a global reset of editable settings
- **THEN** compendium selections SHALL use the new registered defaults

### Requirement: Release warning explains Advanced selections

The 14.3 changelog SHALL contain a generated Breaking Change notice explaining defaults, saved selections and opt-in/out without requiring character reimport.

#### Scenario: Existing world upgrade

- **WHEN** the 14.3 release notice is generated and displayed
- **THEN** it SHALL identify the affected packs and the settings groups where the GM can turn them off or on
- **AND** it SHALL declare that reimport is not required
