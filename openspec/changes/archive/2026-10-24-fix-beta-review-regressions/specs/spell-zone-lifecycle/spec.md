## ADDED Requirements

### Requirement: Player zone requests are authenticated and source-bound

The active GM SHALL process player zone-draft and persistent-zone requests using the authenticated `userId` supplied by the Foundry [`updateActor` document hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), not a user ID in a socket payload. Before creating a [`RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), the GM SHALL verify the requester owns the caster [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), the spell [`Item`](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) belongs to that Actor, and the effective Zone and Pre-Effects come from that Item. The GM SHALL use only a draft owned by that requester and casting dialog for final geometry.

#### Scenario: Authenticated successful player cast

- **WHEN** an owner places a draft and successfully casts a persistent-zone spell using the supernatural dialog
- **THEN** the active GM SHALL create one persistent Region with the Item's effective Zone and Pre-Effects and the stored draft geometry
- **AND** it SHALL consume that cast evidence once

#### Scenario: Draft confirmation precedes a player cast

- **WHEN** an owner places a persistent-zone draft and immediately attempts to cast
- **THEN** the dialog SHALL confirm placement only after the GM-created draft Region is visible to that client
- **AND** it SHALL not spend the cast before that draft is available

#### Scenario: Forged payload cannot create a Region

- **WHEN** a player submits a request with another user's identity, an unowned caster, a foreign or missing spell Item, altered Pre-Effects, or a draft owned by another user
- **THEN** the active GM SHALL create no persistent Region or Zone effect

#### Scenario: Draft ignores untrusted Region behavior data

- **WHEN** the owner submits placement data that includes Region behaviors, flags, or appearance fields beyond the placement
- **THEN** the active GM SHALL regenerate the draft from the source spell's Zone profile and checked caster Token
- **AND** the extra submitted Region data SHALL not appear on the stored draft

#### Scenario: Failed or replayed cast cannot create a Region

- **WHEN** the referenced cast evidence is absent, failed, belongs to another user or source, or has already been consumed
- **THEN** the active GM SHALL create no persistent Region

#### Scenario: Unauthenticated socket payload is inert

- **WHEN** a client emits the legacy privileged `createPersistentZone` socket message directly
- **THEN** the active GM SHALL not create a Region or apply its Pre-Effects
