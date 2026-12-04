## ADDED Requirements

### Requirement: Reviewed Item-target spells author Item effect profiles

The `_source/` spell Items for _Bannschwert_ and _Adamantium Erzstruktur_ SHALL author reviewed Item-target Pre-Effects using [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) behavior. Their configured target restrictions, duration, provenance, and Mächtige-Magie scaling SHALL reflect the rule text. Unsupported optional choices SHALL remain legible for manual adjudication instead of being silently approximated.

#### Scenario: Bannschwert source profile

- **WHEN** the _Bannschwert_ source Item is examined or cast on an eligible owned weapon
- **THEN** it SHALL define a persistent Item-only `MAGISCH` damage-type override and an exact-weapon +2 banishment modifier
- **AND** its existing Mächtige-Magie weapon-range selection SHALL be retained

#### Scenario: Adamantium on a weapon

- **WHEN** _Adamantium Erzstruktur_ succeeds on one eligible owned weapon of at most 16 Stein without weight-extending modifications
- **THEN** that weapon's prepared hardness SHALL be doubled and its computed damage SHALL gain 2 plus 1 per selected Mächtige-Magie stage
- **AND** its source hardness and damage formula SHALL remain unchanged

#### Scenario: Adamantium on armor

- **WHEN** _Adamantium Erzstruktur_ succeeds on one eligible owned armor of at most 16 Stein without weight-extending modifications
- **THEN** that armor's prepared hardness SHALL be doubled and its prepared RS SHALL gain 1 plus 1 for every two selected Mächtige-Magie stages

#### Scenario: Adamantium expires

- **WHEN** the one-hour Item effect expires or is released
- **THEN** its Item-specific hardness, damage, and RS changes SHALL cease without changing another Item
