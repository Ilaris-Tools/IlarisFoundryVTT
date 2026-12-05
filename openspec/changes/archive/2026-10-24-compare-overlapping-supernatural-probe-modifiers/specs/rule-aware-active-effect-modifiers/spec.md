## MODIFIED Requirements

### Requirement: Resolver selects competing supernatural components by context

The system SHALL resolve modifiers from the active effects returned by
[Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects),
using one output context and comparison group at a time. All semantic targets
eligible for the same skill or attribute roll SHALL form one comparison group;
TP and Waffenschaden semantic modifiers SHALL continue to use the same damage
comparison group. It SHALL add every matching ordinary contribution. In Ilaris
rule mode, it SHALL separately select the strongest positive component and the
strongest negative component whose modifier uses `strongest-supernatural` and
whose effect is classified as übernatürlich. The selection SHALL compare
matching components from the same ActiveEffect as well as from different
ActiveEffects, but only against components of the same sign. It SHALL determine
strength from `comparisonValue`, or from the linear value if no explicit
comparison value is needed. The selected and suppressed ledger SHALL describe
the result of this single comparison.

#### Scenario: Specific supernatural component wins inside one effect

- **WHEN** one übernatürlicher ActiveEffect grants +1 AT generally and +2 AT
  for Klingenwaffen
- **THEN** its contribution for a Klingenwaffen attack SHALL be +2
- **AND** the general +1 component SHALL be suppressed for that Klingenwaffen
  attack
- **AND** its contribution for another Fertigkeit SHALL be +1

#### Scenario: Stronger overlapping effect suppresses only its overlap

- **WHEN** a +4 übernatürlicher AT modifier applies generally and a +8
  übernatürlicher Klingenwaffen modifier applies to a Klingenwaffen attack
- **THEN** the resolved AT bonus for that Klingenwaffen attack SHALL contain
  +8 instead of +4
- **AND** the +4 modifier SHALL remain available in non-overlapping contexts

#### Scenario: Ordinary contribution survives supernatural suppression

- **WHEN** a character has a +2 ordinary contribution, a +4 übernatürlicher
  contribution, and a +8 übernatürlicher contribution for the same output
  context
- **THEN** the resolved bonus in Ilaris rule mode SHALL be +10

#### Scenario: Strongest positive and negative contributions both apply

- **WHEN** matching supernatural modifiers provide +8, -3, and -5 for the
  same output context
- **THEN** the resolver SHALL select +8 as the strongest positive contribution
- **AND** it SHALL select -5 as the strongest negative contribution
- **AND** the resolved supernatural total SHALL be +3 before ordinary
  contributions are added

#### Scenario: Dice comparison uses expected value

- **WHEN** competing values include a linear `2W6` modifier
- **THEN** the resolver SHALL use `7` as its comparison magnitude unless an
  explicit `comparisonValue` is configured

#### Scenario: Damage comparison ignores later maneuvers

- **WHEN** a +3 TP effect and a +2 Waffenschaden effect compete and a later
  maneuver such as Hammerschlag or Unaufhaltsam modifies ordinary weapon
  damage
- **THEN** the resolver SHALL select +3 from the raw effect magnitudes
- **AND** the later maneuver SHALL NOT alter either effect's comparison value
  or resolved contribution

#### Scenario: General and talent targets overlap on one supernatural roll

- **WHEN** a Zähigkeit check matches a +1 supernatural `probe` modifier for
  Selbstbeherrschung and a +10 supernatural `talent` modifier for Zähigkeit,
  both with `strongest-supernatural`
- **THEN** the resolved bonus SHALL be +10
- **AND** the ledger SHALL select +10 and suppress +1 for that roll

#### Scenario: The ordinary component still adds on the same roll

- **WHEN** the +1 general-probe component in the preceding case is ordinary
  and the +10 talent component is supernatural
- **THEN** the resolved bonus SHALL be +11
- **AND** neither ordinary contribution nor its effect document SHALL be
  suppressed

#### Scenario: General bonus remains on a roll without talent

- **WHEN** no talent is selected for Selbstbeherrschung and only the +1
  general-probe modifier matches
- **THEN** the resolved bonus SHALL be +1
