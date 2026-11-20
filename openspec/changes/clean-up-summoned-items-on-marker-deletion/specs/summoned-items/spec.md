## ADDED Requirements

### Requirement: Manually ending a summon removes only its linked Item

When the Actor effect-tab trash action removes an Actor-owned `summonItemMarker`, the system SHALL use the marker's own [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) to locate the linked [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), confirm it is the same summoned application, and remove it before removing the [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html). Independent summons and ordinary effects SHALL remain unchanged.

#### Scenario: Two independent summons

- **WHEN** an authorized owner or GM deletes one summon marker using the effect-tab trash action while two summon copies exist
- **THEN** only the marker's matching Item and marker SHALL disappear
- **AND** the other Item, its marker, and all unrelated Items SHALL remain.

#### Scenario: Item was previously manually deleted

- **WHEN** the linked summoned Item no longer exists when the user deletes its marker
- **THEN** the system SHALL remove the marker without error and without removing any other Item.

#### Scenario: Existing Item does not match the marker

- **WHEN** an Item at the linked ID lacks trustworthy summon provenance or has a different application ID or source
- **THEN** the system SHALL retain that Item and the marker and report a recoverable error rather than guessing.

#### Scenario: Item deletion fails or is not authorized

- **WHEN** the Item deletion is rejected, vetoed, or lacks permission
- **THEN** the Item and marker SHALL remain and the acting user SHALL receive a readable error.

#### Scenario: Marker deletion fails after Item deletion

- **WHEN** the linked Item was removed but marker deletion is subsequently vetoed
- **THEN** the surviving marker SHALL remain retryable, and retrying SHALL remove no unrelated Item.

#### Scenario: Simultaneous and repeated endings

- **WHEN** manual deletion and another supported ending overlap or a deletion is repeated
- **THEN** the result SHALL be idempotent and SHALL not delete or alter another summon.

#### Scenario: Existing lifecycle paths

- **WHEN** the summon ends by normal expiry, final charge use or concentration interruption
- **THEN** those existing behaviors SHALL remain effective without duplicate deletion or interference with independent summons.

#### Scenario: Non-summon ActiveEffect

- **WHEN** the effect-tab trash action deletes an effect that is not an Actor-owned summon Item marker
- **THEN** the normal existing deletion or condition-source handling SHALL remain unchanged.
