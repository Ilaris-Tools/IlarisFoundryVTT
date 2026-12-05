## MODIFIED Requirements

### Requirement: Accepted partial damage remains explicitly bounded

_Seelenfeuer_ SHALL define a one-time direct-damage Pre-Effect only; its omitted ongoing mechanics SHALL remain documented as manual/deferred. _Wand aus Flammen_ SHALL instead use the reviewed persistent rectangular Zone lifecycle, applying its configured damage on eligible traversal and KO 12 _Nachbrennen_ check on entry. _Pandämonium_ SHALL use the reviewed persistent passive-Zone lifecycle defined by the `pandemonium-zone-spell` capability; its _Unheilig_ exception SHALL remain explicitly documented as manual until generic Vorteil applicability exists.

#### Scenario: Remaining damage-only approximation is applied once

- **WHEN** _Seelenfeuer_ succeeds against selected targets
- **THEN** its configured direct damage SHALL be applied once through the shared damage pipeline
- **AND** the system SHALL not claim to automate its omitted repeating behavior

#### Scenario: Flammenwand is no longer a one-time approximation

- **WHEN** a contributor reviews _Wand aus Flammen_ after this change
- **THEN** it SHALL be identified as a persistent traversal Zone with an entry-side KO 12 check
- **AND** it SHALL not be described as a one-time direct-damage-only approximation

#### Scenario: Pandämonium is no longer a one-time approximation

- **WHEN** a contributor reviews the supported spell inventory after this change
- **THEN** _Pandämonium_ SHALL be identified as a persistent passive Zone
- **AND** it SHALL not be described as a one-time damage-only approximation
