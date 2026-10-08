## MODIFIED Requirements

### Requirement: DOT (Damage Over Time) effects

The system SHALL support DOT effects using the `change.type === "dot"` change
type registered as a first-class Foundry V14 change type via
`foundry.data.fields.TypeDataField`. An active finite `ownerTurns` DOT SHALL
continue to resolve at the end of its owner's turn and use its normal timing
decrement/expiry lifecycle. An active infinite DOT owned by a passive Zone
application SHALL resolve once at the end of its owner's turn without setting
expiry flags, decrementing timing, or expiring. A DOT SHALL resolve supported
numeric or dice-formula values and its configured damage type through the
shared damage path before updating the owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html); its [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) result SHALL identify the source effect and rolled typed damage without claiming that the roll total equals the resulting wounds or exhaustion points. The valid DOT keys SHALL be exactly `system.gesundheit.wunden` and canonical `system.gesundheit.erschoepfung`; saved `system.gesundheit.erschoepfungen` SHALL remain a legacy alias for exhaustion. The configured damage type SHALL exist, be non-healing, and target the health pool designated by the key before the DOT mutates health. A missing damage type SHALL default to `PROFAN` only for a wound DOT if that type exists and targets wounds; a missing exhaustion type SHALL fail validation. For implementation, use the documented [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), and [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) APIs.

#### Scenario: DOT effect identification

- **WHEN** an effect has a `type === "dot"` change with the wound, singular exhaustion, or legacy plural exhaustion key
- **THEN** the change SHALL be identified as a DOT change
- **AND** an unrelated health or nested key SHALL NOT be identified as a supported DOT target

#### Scenario: Finite DOT damage application

- **WHEN** an active finite owner-turn effect with a valid DOT change reaches its
  documented owner-turn end processing
- **THEN** the DOT damage SHALL be applied to the owning actor and a ChatMessage SHALL be created documenting the tick
- **AND** its existing duration decrement and expiry behavior SHALL remain
  unchanged

#### Scenario: Infinite passive-Zone DOT tick

- **WHEN** an active passive-Zone-owned infinite DOT reaches its owner's turn
  end during forward combat progression
- **THEN** it SHALL apply exactly one DOT tick through the shared damage path
- **AND** its timing remaining value and Region-owned lifetime SHALL remain
  unchanged

#### Scenario: Formula and typed DOT damage

- **WHEN** a wound DOT has the formula `2W6+1W6` and damage type `PROFAN`
- **THEN** the system SHALL roll the formula and apply the resolved typed
  damage once
- **AND** it SHALL not add an unrolled formula string to actor health data

#### Scenario: Exhaustion DOT uses matching type

- **WHEN** a DOT uses the singular exhaustion key or saved plural alias and a configured damage type whose behavior targets exhaustion
- **THEN** an eligible tick SHALL apply through the shared damage path to `system.gesundheit.erschoepfung` and SHALL not update wounds

#### Scenario: Invalid DOT does not partially mutate health

- **WHEN** a DOT formula is invalid, its key is unsupported, its damage type is unavailable or healing, or its key and type target different health pools
- **THEN** the system SHALL issue a GM-facing warning
- **AND** it SHALL not partially update the actor's health data or post a damage-applied source message

#### Scenario: Source message reports rolled damage rather than health points

- **WHEN** a valid typed DOT roll resolves but the shared damage path awards fewer health points than the roll total after thresholds
- **THEN** the source message SHALL identify the effect, rolled value, and configured type without claiming that many wounds or exhaustion points were applied
