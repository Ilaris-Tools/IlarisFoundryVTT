## ADDED Requirements

### Requirement: Weapon properties show an empty state and explain migration

Melee and ranged [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) weapon sheets SHALL explain an empty property list while retaining the add action. The legacy property migration action SHALL be labeled as an exceptional operation, explain its effect before use and be offered only to users authorized by its handler.

#### Scenario: No properties exist

- **WHEN** a weapon has no properties
- **THEN** the sheet SHALL show an explanatory empty state and keep `Eigenschaft hinzufügen` available

#### Scenario: Migration is offered to an authorized user

- **WHEN** an authorized user inspects the legacy migration action
- **THEN** the sheet SHALL explain what it changes before activation
- **AND** an unauthorized user SHALL not be offered an actionable migration control
