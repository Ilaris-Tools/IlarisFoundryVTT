## ADDED Requirements

### Requirement: Timed condition sources advance only at their owner's phase

An owner-turn timed source on a canonical condition [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL advance only when its owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)'s [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html) reaches that source's configured turn-start or turn-end phase. Other combatants' transitions SHALL NOT change the source. A manual or separately timed source on the same condition effect SHALL remain independent.

#### Scenario: Another combatant ends a turn

- **WHEN** A has a timed Position4 source with two owner-turn-end phases remaining and B ends a turn
- **THEN** A's source SHALL still have two phases remaining.

#### Scenario: Owner's source expires while manual source remains

- **WHEN** A's last owner-turn-end phase expires its automated Position4 source while A has a manual Position4 source
- **THEN** only the automated source SHALL be removed and the shared condition effect SHALL remain.

#### Scenario: Nachbrennen retains its owner-turn-start cadence

- **WHEN** A has a pending Nachbrennen source and B starts one or more turns before A's next turn
- **THEN** A's Nachbrennen counter SHALL not advance until A's own eligible turn start.
