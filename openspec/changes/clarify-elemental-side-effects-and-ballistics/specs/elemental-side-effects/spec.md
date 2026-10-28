## ADDED Requirements

### Requirement: A Pre-Effect does not duplicate its inherited elemental side effect

The system SHALL distinguish side effects inherited from configured damage types from standalone side effects in the spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) editor. If both routes in the same Pre-Effect request the same effect ID, it SHALL perform at most one resistance check and apply at most one resulting effect. A separate standalone no-damage Pre-Effect remains supported even when another Pre-Effect deals damage of that type.

#### Scenario: Stale Ignifaxius with duplicate Nachbrennen

- **WHEN** an owned Ignifaxius has Feuer damage and an explicit Nachbrennen selection
- **THEN** the UI identifies the redundant selection and a hit requests at most one Nachbrennen resistance
