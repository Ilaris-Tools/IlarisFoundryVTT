## ADDED Requirements

### Requirement: One hit resolves each elemental side effect once

The system SHALL distinguish side effects inherited from configured damage types from standalone side effects in the spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) editor. If both routes request the same effect ID on one hit, it SHALL perform at most one resistance check and apply at most one resulting effect. Standalone no-damage effects remain supported.

#### Scenario: Stale Ignifaxius with duplicate Nachbrennen

- **WHEN** an owned Ignifaxius has Feuer damage and an explicit Nachbrennen selection
- **THEN** the UI identifies the redundant selection and a hit requests at most one Nachbrennen resistance
