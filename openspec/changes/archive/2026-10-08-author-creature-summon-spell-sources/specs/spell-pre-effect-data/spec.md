## ADDED Requirements

### Requirement: Reviewed creature summoning spell sources author base summons

The fourteen reviewed spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources SHALL each contain exactly one non-instant `summonCreature` Pre-Effect that selects a creature [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) from the configured [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) and creates an unlinked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) in the active [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) through the existing summon behavior. Each payload SHALL have zero base duration, no native changes or Ilaris modifiers, disabled bound-resource and domination automation, and no timed lifetime or fixed source UUID. The source Item SHALL retain its existing rule text.

#### Scenario: Elemental Herbeirufung sources select elementals

- **WHEN** _Herbeirufung des Feuers_, _Herbeirufung des Wassers_, _Herbeirufung der Luft_, _Herbeirufung des Erzes_, _Herbeirufung des Humus_, or _Herbeirufung des Eises_ is examined in `_source`
- **THEN** its single summon profile SHALL allow only `system.kreaturentyp: "elementar"`
- **AND** it SHALL not contain a spell-specific element filter; the player SHALL choose an Actor of the intended element

#### Scenario: Elemental Macht sources select elementals

- **WHEN** _Macht des Feuers_, _Macht des Wassers_, _Macht der Luft_, _Macht des Erzes_, or _Macht des Humus_ is examined in `_source`
- **THEN** its single summon profile SHALL allow only `system.kreaturentyp: "elementar"`
- **AND** it SHALL not contain a spell-specific element filter

#### Scenario: Daemonic and undead sources select their creature types

- **WHEN** _Invocatio_ or _Macht der Ungeformten_ is examined in `_source`
- **THEN** its single summon profile SHALL allow only `system.kreaturentyp: "daemon"`
- **WHEN** _Totes handle!_ is examined in `_source`
- **THEN** its single summon profile SHALL allow only `system.kreaturentyp: "untot"` and its token SHALL remain until manually removed when the binding ends

#### Scenario: Packed elemental spell summons a selected Actor

- **WHEN** a GM casts the packed _Herbeirufung des Feuers_, selects an elemental creature type, and chooses a Fire elemental Actor in the summon dialog
- **THEN** the existing summon flow SHALL create an unlinked token for that chosen Actor with summon provenance in the active Scene
- **AND** the source SHALL not imply automatic element validation, material adjudication, binding, readiness, or tiered spell cost and difficulty resolution
