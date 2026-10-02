# pandemonium-zone-spell Specification

## Purpose

Canonical requirements for the reviewed persistent passive-Zone implementation
of _Pandämonium_.

## Requirements

### Requirement: Pandämonium is authored as a passive damage Zone

The _Pandämonium_ compendium [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source SHALL define a freely placed, persistent circle with a two-step base radius and 16-step casting range. The radius of its [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) SHALL increase by four Schritt per Mächtige-Magie QS. It SHALL use passive Zone effects, create applications for initial occupants and later entrants, and retain its one-hour duration through the existing scene-round Zone lifecycle. Its passive non-instant Pre-Effect SHALL be an infinite `system.gesundheit.wunden` DOT of `2W6` `PROFAN` damage; Mächtige Magie SHALL add `+1W6` to every tick.

#### Scenario: Radius scales with Mächtige Magie

- **WHEN** _Pandämonium_ is placed with Mächtige-Magie QS 0, 1, or 2
- **THEN** the resulting circle SHALL have a radius of 2, 6, or 10 Schritt respectively
- **AND** its range, damage profile, and duration SHALL remain unchanged

#### Scenario: Contained Token receives ongoing Pandämonium damage

- **WHEN** _Pandämonium_ is successfully placed with a non-caster Token inside
- **THEN** that Token SHALL receive one visible Region-owned infinite DOT
  ActiveEffect
- **AND** its next supported owner-turn end SHALL resolve `2W6 PROFAN` damage

#### Scenario: Leaving ends Pandämonium damage

- **WHEN** an affected Token leaves the _Pandämonium_ Region
- **THEN** its Region-owned DOT SHALL be removed
- **AND** later owner turns SHALL not resolve another Pandämonium tick

### Requirement: Pandämonium requires GE 16 to move through its Zone

_Pandämonium_ SHALL enable the generic Zone movement-resistance profile with GE 16. It SHALL apply to normal movement within, into, or out of the Zone; its damage remains independent and is not reapplied by movement resistance. Occupants with an embedded _Unheilig_ Item SHALL be excluded by the existing Zone target filter, including from the movement-resistance path. The system SHALL report failed movement for GM resolution; it SHALL NOT automatically reposition a Token.

#### Scenario: Failed movement is not automatic movement control

- **WHEN** an affected Token fails _Pandämonium_'s GE 16 movement resistance
- **THEN** the system SHALL create the source-linked origin-restoration marker
  and send its German instruction
- **AND** it SHALL not move the Token or apply an extra damage tick

#### Scenario: Unheilig is excluded by the existing target filter

- **WHEN** an occupant has an embedded Item named _Unheilig_
- **THEN** Pandämonium SHALL not apply its Zone damage or movement-resistance path to that occupant
