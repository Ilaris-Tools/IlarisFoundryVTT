## Purpose

Effect-owned Corpofesso exhaustion intervals triggered by owner initiative phases in a started Encounter.

## Requirements

### Requirement: Physical-exertion effects may use a live Actor-System interval source

A pre-effect MAY specify `physicalExertion.intervalSource` as a dot path beginning with `system.` and ending at a scalar numeric property of its target [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). The resulting [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL retain that fixed path in `system.ilarisPhysicalExertion.intervalSource` and SHALL evaluate the current prepared Actor value at the same path at each eligible owner phase. The processor SHALL NOT switch an effect to a different source path during its lifetime. Valid values SHALL be finite and positive; the effective interval SHALL be their floored integer value with a minimum of 1. An effect without an interval-source path SHALL continue using its valid stored `interval`. An effect with an invalid or missing configured source SHALL not advance progress or award Erschöpfung until the source becomes valid; it SHALL NOT fall back to a stale snapshot.

#### Scenario: DH\* value changes with a buff

- **WHEN** a Corpofesso effect has `intervalSource: "system.abgeleitete.dh"` and the Actor's prepared DH\* changes from 3 to 6
- **THEN** the next eligible owner phase SHALL use interval 6 without replacing already counted progress or changing `intervalSource`

#### Scenario: Different effects may select different Actor-System values

- **WHEN** one effect was created with `system.attribute.MU.wert` and another with `system.abgeleitete.ws` on the same Actor
- **THEN** each effect SHALL read its own current numeric source value at its next eligible owner phase
- **AND** each effect SHALL retain its own configured path throughout its lifetime, without either path being hard-coded to DH\* or the spell name Corpofesso

#### Scenario: Invalid source pauses only its effect

- **WHEN** a configured path leaves `actor.system`, is absent, or resolves to a nonnumeric, nonfinite, or nonpositive value
- **THEN** that effect SHALL preserve progress and award no Erschöpfung for that phase
- **AND** another valid effect on the Actor SHALL continue independently
- **AND** the invalid configuration SHALL be diagnosable without repeated round-by-round messages

#### Scenario: Legacy interval remains valid

- **WHEN** an existing physical-exertion effect has a positive stored `interval` but no `intervalSource`
- **THEN** it SHALL continue to mature according to that stored interval

### Requirement: Corpofesso tracks encounter initiative phases independently

The system SHALL use a started [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) Encounter and each participating [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html)'s completed owner turn as the clock for Corpofesso. It SHALL advance each active matching [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)'s existing `ilarisPhysicalExertion.progress` exactly once per eligible forward phase when that effect has a valid interval. Corpofesso SHALL configure `system.abgeleitete.dh` as its fixed live interval source and SHALL award the owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) one direct Erschöpfung when its current positive DH\*-derived interval matures. Existing effects without a source path SHALL continue using their stored finite positive interval. Progress SHALL be independent for concurrent effects and SHALL survive changes in the value at the configured path. The system SHALL NOT use roll completion, ordinary DOT changes, or Token movement as an additional Corpofesso clock.

#### Scenario: Combat phase without a roll counts

- **WHEN** an affected Combatant in a started Encounter completes an owner initiative phase and takes no action or makes no roll
- **THEN** each active Corpofesso effect on that Combatant's Actor with a valid interval SHALL advance its own progress by exactly one

#### Scenario: DH\* interval awards direct exhaustion

- **WHEN** a Corpofesso effect completes an eligible owner phase and its preserved progress plus one reaches or exceeds the Actor's current valid DH\*-derived interval
- **THEN** its progress SHALL reset to zero and its Actor SHALL gain exactly one Erschöpfung through direct health update
- **AND** WS, WS\*, armor, damage type, and LEP conversion SHALL NOT change that point count

#### Scenario: DH\* increase or decrease preserves counted phases

- **WHEN** a DH\* bonus begins or ends while a Corpofesso effect has progress
- **THEN** the next eligible phase SHALL use the new DH\* and retain previous progress until that phase settles
- **AND** if the new threshold is already passed, that phase SHALL award at most one Erschöpfung and reset progress to zero

#### Scenario: Rolls do not add extra phases

- **WHEN** an affected Combatant makes several physical-skill or combat rolls during one owner phase
- **THEN** that owner phase SHALL advance each matching effect at most once
- **AND** rolls outside that owner phase SHALL NOT advance its progress

#### Scenario: Encounter must be running and contain the target

- **WHEN** there is no Encounter, an Encounter has not started or has ended, or the affected Actor has no participating Combatant whose owner phase completes
- **THEN** Corpofesso SHALL NOT automatically advance its initiative-phase progress
- **AND** the Actor's rolls outside a started Encounter SHALL NOT substitute for a phase

#### Scenario: Concurrent effects remain independent

- **WHEN** one Actor has multiple Corpofesso effects with separate progress and intervals
- **THEN** one eligible owner phase SHALL advance each active effect with a valid interval once
- **AND** only effects whose intervals mature SHALL award their own Erschöpfung point

#### Scenario: Final active phase can count before expiry

- **WHEN** a Corpofesso effect reaches the end of its duration on a forward eligible owner phase
- **THEN** that phase SHALL settle at most once before natural expiry at the same turn boundary
- **AND** a previously disabled, suppressed, dispelled, expired, or deleted effect SHALL award no later exhaustion

#### Scenario: Round wrap and rewind do not duplicate progress

- **WHEN** the last Combatant's turn wraps to a new round, the same update is delivered twice, or the Encounter is rewound
- **THEN** each forward owner phase SHALL count at most once and rewinding SHALL award no new Erschöpfung

#### Scenario: Ordinary effects keep their behavior

- **WHEN** an Actor with ordinary ActiveEffects or DOT changes completes an eligible owner phase
- **THEN** those effects SHALL NOT gain Corpofesso progress or direct Erschöpfung from this rule
- **AND** ordinary typed DOT outcomes SHALL retain their existing owner-turn processing

#### Scenario: Entering the turn does not yet count

- **WHEN** a Combatant's owner turn begins but does not end
- **THEN** Corpofesso progress and Erschöpfung SHALL remain unchanged until that turn ends
