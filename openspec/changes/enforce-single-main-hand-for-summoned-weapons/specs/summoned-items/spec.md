## MODIFIED Requirements

### Requirement: Summoned weapons are equipped as main weapons

The system SHALL equip a successfully summoned `nahkampfwaffe` or `fernkampfwaffe` in the recipient's single shared main-weapon slot, clearing `system.hauptwaffe` on any other selected melee or ranged weapon. It SHALL honor the existing hand-selection rules without silently deleting other weapons or their summon markers. If creation fails, it SHALL NOT leave unintended hand-selection changes. Expiry SHALL remove the clone but SHALL NOT restore the previous selection.

#### Scenario: Summoned weapon is available in hand

- **WHEN** a target successfully receives a summoned weapon
- **THEN** the weapon SHALL appear in that target's inventory
- **AND** it SHALL be the only selected Hauptwaffe across both weapon types

#### Scenario: Opposite weapon types and independent expiry

- **WHEN** a target summons a melee weapon followed by a ranged weapon, or vice versa
- **THEN** only the newer weapon SHALL occupy the main slot
- **AND** the previous weapon and its own summon marker SHALL remain until their own lifecycle ends
- **AND** expiry SHALL NOT automatically reselect a previous weapon

#### Scenario: Summon creation fails

- **WHEN** a summoned weapon or its required marker cannot be created
- **THEN** the failed summon SHALL leave no unintended new weapon or changed hand selection
