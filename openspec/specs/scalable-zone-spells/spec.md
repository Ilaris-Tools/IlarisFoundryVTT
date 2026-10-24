## Purpose

Source-defined scaling for persistent spell zones and their fire effects.

## Requirements

### Requirement: Source zones scale geometry and fire effects

Persistent source zones SHALL materialize configured dimension increments per Mächtige-Magie QS. Each of the six reviewed elemental walls SHALL start at length 4 Schritt and SHALL gain 2 Schritt length per purchased QS; its height SHALL start at the spell's stated base height and gain the stated increment. _Wand aus Flammen_ SHALL retain its existing 4W6 crossing damage plus 2W6 per QS and KO 12 _Nachbrennen_ on entry.

#### Scenario: Wand aus Flammen is a scaled traversal wall

- **WHEN** Wand aus Flammen is cast with Mächtige Magie
- **THEN** its rectangle scales as authored, deals `4W6+2W6` per QS on traversal, and requests KO 12 Nachbrennen on entry

#### Scenario: Dornen length and height now scale

- **WHEN** Wand aus Dornen is cast with two purchased Mächtige-Magie QS
- **THEN** the created [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) SHALL have length 8 and height 5 Schritt
- **AND** its existing GE 16 and 2W6 traversal behavior SHALL not change

#### Scenario: Other wall dimensions follow their texts

- **WHEN** Gletscherwand, Orkanwand, Wasserwand, or Wand aus Erz is cast with one purchased Mächtige-Magie QS
- **THEN** each created [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) SHALL have length 6 Schritt
- **AND** its height SHALL be respectively 4, 12, 4, or 4 Schritt
