## Purpose

Cleanup of all artifacts belonging to an interrupted concentrated cast.

## Requirements

### Requirement: Concentrated applications end atomically on agreed interruption

`requiresConcentration` applications SHALL end when their caster starts another spell, makes another skill roll, or fails the documented damage disturbance check.

#### Scenario: One interrupted cast cleans only its own artifacts

- **WHEN** a caster interrupts one concentration application
- **THEN** its effects, summons, Items, Tokens, and Regions SHALL be removed without affecting another cast

### Requirement: Concentration discovery and cleanup include Item-owned effects

The system SHALL treat an [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) embedded in an existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) owned by a world or Scene-token [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) as a concentration artifact when its provenance exactly matches the caster UUID and application ID. The established interruption paths SHALL delete only matching Item effects through the owning Item's embedded-document API and SHALL preserve the Item and every unrelated effect. This SHALL apply to transferred and non-transferred Item effects.

#### Scenario: Item effect is the only artifact

- **WHEN** a concentrated application has only one Item-owned ActiveEffect and its caster starts another spell or skill roll
- **THEN** the application SHALL be discovered and that Item effect SHALL be removed
- **AND** its owning Item SHALL remain

#### Scenario: Damage disturbance interrupts an Item application

- **WHEN** a caster fails the established concentration disturbance check for an Item-only application
- **THEN** the matching Item-owned ActiveEffect SHALL be removed and the Item's prepared value SHALL return to its source-derived value

#### Scenario: Multiple casts share an Item

- **WHEN** one Item carries effects from two concentration applications and only one application is interrupted
- **THEN** only effects with the interrupted caster/application pair SHALL be deleted
- **AND** effects from the other application SHALL remain

#### Scenario: Mixed artifacts and repeated interruption

- **WHEN** an interrupted application has Actor and Item effects and its cleanup is requested twice
- **THEN** each matching artifact SHALL be removed at most once without deleting unrelated documents or failing the second request
