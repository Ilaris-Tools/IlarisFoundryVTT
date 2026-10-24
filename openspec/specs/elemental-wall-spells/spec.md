## Purpose

Persistent elemental wall spell sources, their traversal effects, and visible manual boundaries.

## Requirements

### Requirement: Reviewed elemental walls have persistent source Zones

The source [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) for each of _Wand aus Flammen_, _Wand aus Dornen_, _Gletscherwand_, _Orkanwand_, _Wasserwand_, and _Wand aus Erz_ SHALL produce a freely placed, persistent rectangular [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) on the [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) with a base length of 4 Schritt, base height from the spell text, range 8 Schritt, and duration 16 minutes (256 scene rounds). The Region SHALL represent spell position and lifetime; it SHALL NOT claim to physically block [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) movement.

#### Scenario: Four previously text-only walls can be placed

- **WHEN** a successful cast of Gletscherwand, Orkanwand, Wasserwand, or Wand aus Erz confirms a free Zone placement within 8 Schritt
- **THEN** a persistent rectangular Region SHALL be created with length 4 and the respective base height 3, 8, 3, or 3 Schritt
- **AND** it SHALL expire through the existing 256-scene-round lifecycle

#### Scenario: An inert Erz wall is still visible

- **WHEN** Wand aus Erz is cast and a Token moves across its Region
- **THEN** the Region SHALL remain visible for its duration
- **AND** it SHALL NOT issue an invented climb roll, hardness reduction, or automatic Token blockade

### Requirement: Cold and wind walls reuse entry-side elemental effects

_Gletscherwand_ and _Orkanwand_ SHALL treat a real Region `ENTER` movement as the beta interpretation of „Annähern“, using the existing [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) movement segmentation and target-owned resistance flow. Gletscherwand SHALL request KO 12 and apply _Erfrieren_ on failure. Orkanwand SHALL request KK 16 and apply _Zurückstoßen_ on failure. Their respective physical displacement and hardness remain table-managed.

#### Scenario: Gletscherwand entry invokes Erfrieren

- **WHEN** a Token enters Gletscherwand and its Actor fails KO 12
- **THEN** the existing _Erfrieren_ outcome SHALL add one exhaustion point to that Actor
- **AND** a non-entry movement SHALL not repeat the entry check

#### Scenario: Orkanwand entry invokes Zurückstoßen

- **WHEN** a Token enters Orkanwand and its Actor fails KK 16
- **THEN** the existing _Zurückstoßen_ outcome SHALL notify the table to move the Token
- **AND** the system SHALL not reposition the Token automatically

### Requirement: Orkanwand applies fixed traversal exhaustion

_Orkanwand_ SHALL add exactly 2 points of exhaustion plus 1 point per purchased Mächtige-Magie QS on each eligible, deduplicated movement traversal, independently of the KK 16 entry check. The amount SHALL be added directly to the target [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) health value, without wound-threshold damage conversion.

#### Scenario: Orkanwand crossing with two Mächtige QS

- **WHEN** a Token traverses Orkanwand with two purchased Mächtige-Magie QS
- **THEN** its Actor SHALL gain exactly four exhaustion points once for that movement
- **AND** an entry-side KK result SHALL not cancel or duplicate that gain

### Requirement: Water and thorn walls expose their beta boundary

_Wasserwand_ SHALL request KO 16 for its initial entry through the table-managed traversal resistance and SHALL create the existing neutral failure marker on a failed result. An ordinary exit movement SHALL not automatically request a time-gated escape check or add exhaustion. The spell's rule text and German Foundry note SHALL state that later KO 16 exit attempts are allowed every two initiative phases and cost one exhaustion point per attempt regardless of outcome. _Wand aus Dornen_ SHALL retain its existing GE 16 movement resistance and 2W6 movement-triggered consequence while its four-phase exit scheduling, hardness, and regeneration remain table-managed.

#### Scenario: Wasserwand entry fails without exhaustion

- **WHEN** a Token enters Wasserwand and fails KO 16
- **THEN** one neutral failed-entry marker and a correct German GM notice SHALL be created
- **AND** no exhaustion SHALL be automatically added

#### Scenario: Ordinary Wasserwand exit is not a timed attempt

- **WHEN** a Token already inside Wasserwand moves out of its Region
- **THEN** the beta automation SHALL not prompt another KO check or add exhaustion
- **AND** the guide SHALL direct the table to manage the actual timed exit attempt

#### Scenario: Thorn and fire behavior remains available

- **WHEN** _Wand aus Dornen_ or _Wand aus Flammen_ is cast after the new wall sources are packed
- **THEN** their existing resistance, damage, and effect trigger behavior SHALL remain available
- **AND** their manual movement boundaries SHALL remain documented

### Requirement: Wall-specific manual limits are visible to users

The German source [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) notes and Zone quick reference SHALL distinguish automated placement/effects from manual hardness, regeneration, climbing, Token blocking, and timed exit attempts for each of the six walls, without changing the underlying rulebook wording.

#### Scenario: Player reads Wasserwand before casting

- **WHEN** a player opens the packed Wasserwand Item
- **THEN** the rule text SHALL remain intact and a distinct Foundry note SHALL explain its automated initial KO 16 entry and manual two-phase KO 16 exit/exhaustion handling
