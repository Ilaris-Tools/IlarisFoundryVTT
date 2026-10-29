## ADDED Requirements

### Requirement: Binden separates current defense cost from opponent penalty

On a successful Binden defense, the defender's current check SHALL retain its configured `VT -X` maneuver modifier, while the persistent [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL be created exactly once on the attacking [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). The defender SHALL remain the effect source. The penalty SHALL remain through the attacker's next [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) initiative phase as already specified.

#### Scenario: Defender wins with Binden

- **WHEN** the defender chooses Binden with X=4 and wins the defense
- **THEN** the current defense roll SHALL include the maneuver's -4 cost
- **AND** the attacker SHALL receive one continuing -4 VT effect
- **AND** the defender SHALL receive no continuing Binden effect from that exchange.

#### Scenario: Defender does not win

- **WHEN** the Binden defense fails against the attack
- **THEN** no continuing Binden effect SHALL be created on either Actor.
