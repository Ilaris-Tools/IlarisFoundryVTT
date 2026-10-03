## ADDED Requirements

### Requirement: Corpofesso tracks encounter initiative phases independently

The system SHALL use a started [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) Encounter and each participating [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html)'s beginning owner turn as the clock for Corpofesso. It SHALL advance each active matching [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)'s existing `ilarisPhysicalExertion.progress` exactly once per eligible forward phase, irrespective of actions or rolls, and SHALL award the owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) one direct Erschöpfung when that effect's finite, positive DH\*-derived interval matures. Progress SHALL be independent for concurrent effects. The system SHALL NOT use roll completion, ordinary DOT changes, or Token movement as an additional Corpofesso clock.

#### Scenario: Combat phase without a roll counts

- **WHEN** an affected Combatant in a started Encounter begins an owner initiative phase and takes no action or makes no roll
- **THEN** each active Corpofesso effect on that Combatant's Actor SHALL advance its own progress by exactly one

#### Scenario: DH\* interval awards direct exhaustion

- **WHEN** a Corpofesso effect begins its DH\*-th eligible owner phase
- **THEN** its progress SHALL reset to zero and its Actor SHALL gain exactly one Erschöpfung through direct health update
- **AND** WS, WS\*, armor, damage type, and LEP conversion SHALL NOT change that point count

#### Scenario: Rolls do not add extra phases

- **WHEN** an affected Combatant makes several physical-skill or combat rolls during one owner phase
- **THEN** that owner phase SHALL advance each matching effect at most once
- **AND** rolls outside that owner phase SHALL NOT advance its progress

#### Scenario: Encounter must be running and contain the target

- **WHEN** there is no Encounter, an Encounter has not started or has ended, or the affected Actor has no participating Combatant whose owner phase begins
- **THEN** Corpofesso SHALL NOT automatically advance its initiative-phase progress
- **AND** the Actor's rolls outside a started Encounter SHALL NOT substitute for a phase

#### Scenario: Concurrent effects remain independent

- **WHEN** one Actor has multiple Corpofesso effects with separate progress and intervals
- **THEN** one eligible owner phase SHALL advance each active effect once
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

## REMOVED Requirements

### Requirement: Effects track physical-roll exertion independently

**Reason**: Roll completion is not an initiative-phase clock and causes Corpofesso to tick too quickly or miss combat phases without a roll.

**Migration**: Use the started-Encounter phase clock in the new requirement. Existing applied Corpofesso effects retain the same data shape but SHALL be expired and reapplied after deployment because saved progress counted rolls.
