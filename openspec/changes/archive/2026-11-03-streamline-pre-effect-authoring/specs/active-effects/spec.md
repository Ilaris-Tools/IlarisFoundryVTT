## ADDED Requirements

### Requirement: Foundry duration warning is visually and accessibly distinct

The [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) duration editor SHALL identify Core duration fields as outside Ilaris initiative-phase timing with warning text and an accessible icon using theme-aware styling.

#### Scenario: User views the duration tab

- **WHEN** a user opens an Ilaris ActiveEffect duration tab in a light or dark theme
- **THEN** the Foundry-duration notice SHALL be visibly marked as a warning
- **AND** its text SHALL explain that Foundry and modules can still use those fields.
