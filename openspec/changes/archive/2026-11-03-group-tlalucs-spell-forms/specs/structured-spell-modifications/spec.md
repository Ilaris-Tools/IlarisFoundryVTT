## ADDED Requirements

### Requirement: Tlalucs forms are exclusive and legible

Miasmasphaero and Miasmafaxius SHALL be in one exclusive group on the Tlalucs [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). The cast dialog SHALL show forms in a dedicated expandable row before maneuvers with readable descriptions and effective profiles. UI and programmatic selection SHALL reject both at once.

#### Scenario: Select Miasmafaxius

- **WHEN** the player selects Miasmafaxius
- **THEN** Miasmasphaero is unselected and the effective single-target profile is visible

#### Scenario: Invalid dual selection

- **WHEN** both IDs are supplied
- **THEN** the resolver rejects the combination without casting
