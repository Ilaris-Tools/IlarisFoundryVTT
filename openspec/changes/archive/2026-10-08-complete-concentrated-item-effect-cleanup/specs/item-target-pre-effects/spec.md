## ADDED Requirements

### Requirement: Concentrated Item-target Pre-Effects join the caster's concentration lifecycle

When a successful Item-target Pre-Effect requires concentration, its [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html)-owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL carry the same caster UUID and application ID as the rest of that cast. Removing this effect by concentration interruption SHALL leave the existing Item and independent Item effects intact. This requirement extends the `item-target-pre-effects` capability introduced by `add-item-target-pre-effects`, which MUST be synced before this delta is archived.

#### Scenario: Concentrated Item buff ends

- **WHEN** a caster's concentrated Item-target buff is interrupted
- **THEN** its embedded ActiveEffect SHALL be removed from the selected Item
- **AND** the Item SHALL remain owned by its [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) with source data unchanged

#### Scenario: Non-concentrated Item buff persists

- **WHEN** another Item-target application on the same Item does not require concentration
- **THEN** interrupting the concentrated application SHALL NOT remove the non-concentrated effect
