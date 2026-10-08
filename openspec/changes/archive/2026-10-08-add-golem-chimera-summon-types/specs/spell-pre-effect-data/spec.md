## ADDED Requirements

### Requirement: Golem and Chimera creation spells author creature-family summons

_Staub wandle!_, _Stein wandle!_, and _Chimaeroform Hybridgestalt_ [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources SHALL each contain exactly one non-instant base `summonCreature` Pre-Effect with zero base duration, empty `changes` and `ilarisModifiers`, disabled bound-resource and domination automation, no fixed source UUID, and no timed lifetime. Existing German rule text SHALL remain unchanged. The type selector SHALL use the existing configured [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) lookup for matching [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) sources; a valid selected Actor would use the existing [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) summon flow.

#### Scenario: Golem spells declare the Golem type

- **WHEN** _Staub wandle!_ or _Stein wandle!_ is examined in spell `_source/`
- **THEN** its single summon profile SHALL allow only `system.kreaturentyp: "golem"`
- **AND** its source SHALL not imply automatic material selection, one-hour readiness, or bound-resource cost

#### Scenario: Chimaeroform declares the Chimera type

- **WHEN** _Chimaeroform Hybridgestalt_ is examined in spell `_source/`
- **THEN** its single summon profile SHALL allow only `system.kreaturentyp: "chimaere"`
- **AND** its source SHALL not change the classification of `Weißer Hetzer` or other `daimonid` Actors

#### Scenario: Default pack has no matching categorized Actor

- **WHEN** a GM opens one of these packed spells with the current `Ilaris.kreaturen` pack and selects `golem` or `chimaere`
- **THEN** the creature selector SHALL show no matching Actor and the existing no-match warning SHALL be visible
- **AND** the system SHALL not create a token until a matching creature Actor is available and selected

#### Scenario: Existing creature classifications remain intact

- **WHEN** the creature `_source/` pack is examined after the spell data change
- **THEN** `Alter Golem` SHALL remain `mythen` and `Weißer Hetzer` SHALL remain `daimonid`
