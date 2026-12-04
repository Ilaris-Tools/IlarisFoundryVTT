## ADDED Requirements

### Requirement: Missing creature resistance data has an explicit resolution

When a creature [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) lacks a configured resistance skill or talent, the system SHALL use only a documented equivalent value actually present on that Actor. Otherwise it SHALL disclose the missing field and offer an authorized GM manual success/failure decision through [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html). It SHALL NOT invent a PW or treat absence as failure.

#### Scenario: Creature has no Zähigkeit

- **WHEN** a creature must resist an effect configured for Zähigkeit and has no supported value
- **THEN** the GM sees the missing value and can resolve the result manually; the outcome follows that decision
