## ADDED Requirements

### Requirement: Player-created spell spheres require authenticated cast provenance

The active GM SHALL create an [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) spell sphere only for the authenticated user supplied by the Foundry [`updateActor` hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), after verifying owner permission on the caster Actor, the source [`Item`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) parent, an enabled spell-sphere Pre-Effect from that Item, and a successful unused cast message for the same source. Player-controlled user IDs and Pre-Effect definitions SHALL not authorize GM creation.

#### Scenario: Owned successful sphere cast

- **WHEN** the owning player successfully casts a spell with an enabled spell-sphere Pre-Effect
- **THEN** the active GM SHALL create exactly one sphere using the Pre-Effect read from the source Item

#### Scenario: Foreign or replayed sphere request

- **WHEN** a player references an unowned caster, another spell Item, a failed cast, or consumed cast evidence
- **THEN** the active GM SHALL create no sphere

#### Scenario: Legacy sphere socket payload

- **WHEN** a client emits `createSpellSphere` on the system socket with forged fields
- **THEN** the active GM SHALL not create a sphere
