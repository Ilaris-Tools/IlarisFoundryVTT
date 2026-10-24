## Purpose

Pre-effect configurations authored on spells in the `zauberspruche-und-rituale` / `zauberspruche-und-rituale`-style compendia: instant damage, instant healing, and duration-based buffs/debuffs applied on successful casts.

## Requirements

### Requirement: Damage spells have instant pre-effects

Direct damage spells (elemental rays, single-target projectiles) in the `zauberspruche-und-rituale` compendium SHALL include pre-effect configurations that apply instant damage to the target's wounds. A spell whose rule text declares it ballistic SHALL also author the normalized ballistic source marker; that marker SHALL cause no elemental side effect by itself. A configured elemental side effect SHALL be resolved only through the damage type after direct damage succeeds.

Sphere spell source data SHALL declare a structured detonatable sphere and its authored damage profile rather than representing the delayed explosion as immediate target damage.

#### Scenario: Ignifaxius applies 4W6 fire damage

- **WHEN** a GM casts Ignifaxius and the spell succeeds against an undefended visible target
- **THEN** the target SHALL receive `4W6` instant damage to `system.gesundheit.wunden` via `_applyDamageDirectly` with `damageType: FEUER`
- **AND** the configured FEUER side effect SHALL resolve Nachbrennen independently of the ballistic gate

#### Scenario: Mächtige Magie amplifies damage

- **WHEN** Ignifaxius is cast with Mächtige Magie QS 2
- **THEN** the damage formula SHALL evaluate `4W6+2W6+2W6` (base + maechtigBonus × QS)

#### Scenario: All \*faxius spells share the same pre-effect structure

- **WHEN** any \*faxius spell (Ignifaxius, Frigifaxius, Aquafaxius, Humofaxius, Archofaxius, Orcanofaxius) is examined
- **THEN** each SHALL have `preEffects[0].instant: true`, `changes[0].key: "system.gesundheit.wunden"`, `changes[0].amplifiedByMaechtigeMagie: true`, and `damageType` matching the spell's element

#### Scenario: Ballistic source is explicit

- **WHEN** Ignifaxius or another reviewed ballistic source is examined
- **THEN** it SHALL declare the ballistic marker without encoding a spell-name-specific resolution branch

#### Scenario: Ignisphaero authors a detonatable sphere

- **WHEN** Ignisphaero is examined
- **THEN** it SHALL reference the reviewed caster-owned sphere and radial damage profile

### Requirement: Heal spells have instant pre-effects

Heal spells in the compendium SHALL include pre-effect configurations that heal wounds using `damageType: "HEALING_WOUND"` with positive healing values.

#### Scenario: Balsam heals 2W6+4 wounds

- **WHEN** a GM casts Balsam and the spell succeeds
- **THEN** the target SHALL receive `2W6+4` healing via `_applyDamageDirectly` with `damageType: "HEALING_WOUND"`, which reduces wounds by WS thresholds
- **AND** the pre-effect change SHALL have `value: "2W6+4"` (positive, not negative)

#### Scenario: Mächtige Magie amplifies healing

- **WHEN** Balsam is cast with Mächtige Magie QS 1
- **THEN** the heal formula SHALL evaluate `2W6+4+4` (base + maechtigBonus × QS)

#### Scenario: All healing spells use HEALING_WOUND

- **WHEN** any healing spell (Balsam, Geistheilung, Hexenspeichel, Lach dich gesund, Tiere besprechen) is examined
- **THEN** each SHALL have `damageType: "HEALING_WOUND"` with a positive value formula

#### Scenario: Healing values are positive

- **WHEN** any healing spell pre-effect is examined
- **THEN** the `value` field SHALL be a positive formula (e.g., `"2W6+4"` not `"-2W6-4"`)

### Requirement: Buff spells have duration-based pre-effects

Simple buff spells and liturgies (single target, fully representable numeric modifier, non-instant duration) SHALL include pre-effect configurations that create ActiveEffects using Ilaris owner-turn timing. Durations stated in minutes, hours, or days SHALL be converted at one minute = 16 Initiativephasen. Many buff spells require careful key path mapping — some effects map to derived/computed values not directly addressable as data model fields.

Rule-aware bonuses SHALL use semantic `ilarisModifiers` where a raw actor path
cannot express their scope or their non-stacking behavior; classical Foundry
changes remain available for ordinary path changes. During the reviewed duration-aware iteration, every source Item named in the selected-coverage scenario SHALL be migrated in its `_source/` data to the appropriate native change or semantic Ilaris modifier representation.

Buff source data SHALL use the rule-aware armor-protection component where a raw Actor path cannot represent RS, and the structured weapon-enchantment representation for selected existing weapons.

#### Scenario: Axxeleratus creates rule-aware GS, AT, and VT modifiers

- **WHEN** a GM casts Axxeleratus and the spell succeeds
- **THEN** it SHALL create an ActiveEffect with `durationType: "ownerTurns"`
- **AND** its GS bonus (+4) and its AT (+2) and VT (+2) bonuses SHALL be
  represented as Ilaris modifiers with übernatürlicher strongest-effect
  stacking semantics
- **AND** the AT and VT bonuses SHALL retain a general combat scope rather
  than being stored as duplicate `system.modifikatoren` path changes

#### Scenario: Psychostabilis creates an owner-turn semantic MR ActiveEffect

- **WHEN** a GM casts Psychostabilis and the spell succeeds
- **THEN** an ActiveEffect with `baseDuration: 960` SHALL be created
- **AND** it SHALL contain a prepare-phase `mr` Ilaris modifier with
  übernatürlicher strongest-effect stacking semantics
- **AND** it SHALL not contain a native `system.abgeleitete.mr` change
- **AND** the effect SHALL use `system.ilarisTiming.durationType: "ownerTurns"`

#### Scenario: Buff spells with minutes duration use Initiativephasen

- **WHEN** a reviewed buff spell has `wirkungsdauer: "4 Minuten"`
- **THEN** its pre-effect SHALL use `baseDuration: 64`

#### Scenario: Selected converted-duration source Items are migrated

- **WHEN** the duration-aware iteration is prepared for packing
- **THEN** `Tanz der Schwerter`, `Adlerauge Luchsenohr`, `Adlerauge Luchsenohr (Tiergeist)`, `Innere Ruhe`, `Mondsilberzunge`, `Rahjas Wohlgefallen`, `Psychostabilis`, `Psychostabilis (Tiergeist)`, and `Tanz des Ungehorsams` SHALL each have the reviewed `_source/` pre-effect representation

#### Scenario: Armatrutz authors semantic RS

- **WHEN** Armatrutz is examined
- **THEN** it SHALL use the armor-protection component rather than a raw RS path

#### Scenario: Bannschwert authoring uses a weapon enchantment

- **WHEN** Bannschwert is examined
- **THEN** it SHALL define the reviewed selected-weapon persistent effect and range scaling

#### Known key path mappings

| Concept              | Representation                                                                     |
| -------------------- | ---------------------------------------------------------------------------------- |
| AT (Angriff)         | Ilaris roll modifier targeting AT                                                  |
| VT (Verteidigung)    | Ilaris roll modifier targeting VT                                                  |
| GS (Geschwindigkeit) | Ilaris prepare modifier targeting GS                                               |
| MR (Magieresistenz)  | Ilaris prepare modifier targeting MR                                               |
| INI (Initiative)     | `system.abgeleitete.ini`                                                           |
| RS (Rüstungsschutz)  | Rule-aware armor-protection component; no direct derived Actor field               |
| Elemental resist     | ❌ No resistance field exists                                                      |
| Attribut bonus       | Ilaris roll modifier matched to the tested attribute; never changes derived values |

### Requirement: Debuff spells have duration-based pre-effects

Simple debuff spells (single-target, non-instant duration, stat penalty or condition) SHALL include pre-effect configurations that create
[ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
documents with Ilaris turn timing through the established
[Actor embedded-document API](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#creatembeddeddocuments).
Avoid/resist tests are deferred — they depend on whether the spell text
describes the effect as avoidable, not on `system.schwierigkeit`.

Activity-driven debuffs SHALL use the structured physical-exertion representation. Movement-aware debuffs SHALL use structured speed and roll-context components rather than a global Athletik modifier.

#### Scenario: Blitz dich find applies its reviewed timed malus

- **WHEN** a GM casts _Blitz dich find_ successfully against its selected
  target after the existing target-Magieresistenz flow
- **THEN** the target SHALL receive a four-owner-turn ActiveEffect with one
  global `-2` roll modifier using `strongest-supernatural` stacking
- **AND** each Mächtige-Magie QS SHALL add the configured `-1` modifier value
- **AND** the source's existing automatic target-Magieresistenz marker SHALL
  remain enabled

#### Scenario: Fesselranken uses the agreed Umklammern effect shape

- **WHEN** a GM casts _Fesselranken_ successfully against a selected target
- **THEN** the target SHALL receive a four-owner-turn ActiveEffect with GS
  overridden to `0` and an additive global `-4` roll modifier
- **AND** the effect SHALL expose the existing `opposedEscape` ending for the
  target's GE/KK `Befreiungsprobe`
- **AND** the source SHALL not author _Dornenfessel_ damage or a new
  fixed-difficulty escape mode

#### Scenario: Debuff duration uses Initiativephasen

- **WHEN** _Blitz dich find_ or _Fesselranken_ has
  `wirkungsdauer: "4 Initiativphasen"`
- **THEN** its Pre-Effect `baseDuration` SHALL be `4`

#### Scenario: Corpofesso uses physical exertion data

- **WHEN** Corpofesso is examined
- **THEN** it SHALL author the reviewed effect-owned DH\* exhaustion behavior

#### Scenario: Corpofrigo is movement-scoped

- **WHEN** Corpofrigo is examined
- **THEN** it SHALL retain target MR and author the reviewed eight-phase GS multiplier and movement-only Athletik malus

#### Scenario: Target MR enables the resolved cast action

- **WHEN** the target owner returns Corpofrigo's MR W20
- **THEN** the caster dialog SHALL refresh its casting summary so the cast action is available with the resolved difficulty

### Requirement: Krähenruf and Skelettarius author reviewed Actor summon data

The creature compendium SHALL contain a _Krähenschwarm_ source Actor with the
published _Krähenruf_ baseline combat values. _Krähenruf_ SHALL define a timed
`casterAdjacent` actor summon lasting 16 initiative phases and source overrides
that add one WS, AT, and TP per Mächtige-Magie QS. _Skelettarius Totenherr_
SHALL select an `untot` creature through the reviewed summon profile. Corpse
placement and readiness after two initiative phases remain GM-managed in the
beta.

#### Scenario: Krähenruf has a complete timed summon source

- **WHEN** _Krähenruf_ and _Krähenschwarm_ are examined in compendium `_source/`
- **THEN** the spell SHALL reference the creature source by UUID with a 16-phase timed actor-summon pre-effect
- **AND** the source SHALL contain WS 3, Koloss I, INI 6, GS 8, VT 3, RW 2, AT 10, TP `2W6–2`, and Zusätzliche AT I before its configured amplification

#### Scenario: Skelettarius selects an undead creature

- **WHEN** _Skelettarius Totenherr_ is examined in compendium `_source/`
- **THEN** its summon profile SHALL restrict creature selection to `system.kreaturentyp: untot`
- **AND** it SHALL not claim to automate corpse placement or delayed readiness

### Requirement: Reviewed resistance-outcome spell source data

The reviewed spell source Items SHALL use explicit resistance outcome payloads
when their rules assign distinct persistent results to success and failure.
Their marker and modifier effects SHALL preserve the source spell provenance
required by the `supernatural-pre-effects` capability.

#### Scenario: Fluch des Gewürms has distinct resistance outcomes

- **WHEN** _Fluch des Gewürms_ is examined in compendium `_source/`
- **THEN** it SHALL define a Willenskraft 16 resistance Pre-Effect with a
  failure marker labelled `Handlungsunfähig` and a success payload applying a
  global `-4` Ilaris modifier for 16 Initiativephasen

#### Scenario: Krabbelnder Schrecken has distinct resistance outcomes

- **WHEN** _Krabbelnder Schrecken_ is examined in compendium `_source/`
- **THEN** it SHALL define the same reviewed Willenskraft 16 failure-marker
  and success-`-4` outcome pattern for 16 Initiativephasen

#### Scenario: Hexengalle uses a marker instead of a numeric placeholder

- **WHEN** _Hexengalle_ is examined in compendium `_source/`
- **THEN** its failed Zähigkeit 16 resistance result SHALL use a timed,
  spell-traceable `Handlungsunfähig` marker for two Initiativephasen
- **AND** it SHALL not use an unrelated zero-valued modifier merely to create
  an effect document

### Requirement: Reviewed spells author structured forms

The source compendium SHALL author forms for Attributo, Tlalucs Odem Pestgestank, Fortifex arkane Wand, and generic anti-magic talents. Attributo SHALL require exactly one attribute and apply roll-only modifiers without changing raw attributes/derived values. Miasmafaxius SHALL inherit Pestgestank's outcome while overriding its profile. Schimmernder Schild SHALL replace Fortifex's outcome. Every generic anti-magic talent SHALL require exactly one of Gegenzauber, Magie unterdruecken, Zauber aufheben, and Wesenheit bannen.

#### Scenario: Attributo is roll-only

- **WHEN** the FF Attributo form succeeds
- **THEN** it SHALL create +2 FF attribute-test and +1 FF-selected skill-test semantic modifiers
- **AND** it SHALL not change `system.attribute.FF.wert` or a derived value

#### Scenario: Non-suppression anti-magic outcome is transparently player-managed

- **WHEN** _Gegenzauber_, _Zauber aufheben_, or _Wesenheit bannen_ succeeds
- **THEN** cast output SHALL identify the selected form and its configured profile
- **AND** no misleading automatic reaction, zone, target-effect, or entity outcome SHALL be created

### Requirement: Elemental Sphaero variants author the existing sphere profile

The five named elemental [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources SHALL each define `requiresConcentration: true` and one non-instant `spellSphere` Pre-Effect with base 4W6, +1W6 per Mächtige-Magie QS, one-Schritt die falloff, and two-owner-turn duration. Their damage types SHALL be `Aquasphaero: WASSER`, `Archosphaero: ERZ`, `Frigisphaero: EIS`, `Humosphaero: HUMUS`, and `Orcanosphaero: LUFT`. The existing caster-owned sphere [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) lifecycle SHALL be used without name-specific runtime branches.

#### Scenario: Each element uses its configured damage-type side effect

- **WHEN** each of the five source Items is examined
- **THEN** its `spellSphere` SHALL have the shared numeric profile and its own exact elemental damage type
- **AND** its source SHALL not directly hard-code an elemental side-effect ID or instant target damage

#### Scenario: Sphere source retains manual beta boundaries

- **WHEN** a caster uses one of the newly authored sphere sources
- **THEN** deliberate detonation SHALL use the existing sphere ability
- **AND** source data SHALL not falsely claim automated movement, Blickkontakt, or _Vorgegebene Bewegung_

### Requirement: Direct summon counterparts reuse reviewed creature profiles

_Krähenruf (Tiergeist)_ SHALL use the same fixed Krähenschwarm source [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), 16-owner-turn lifetime, and +1 WS/AT/TP per Mächtige-Magie QS as _Krähenruf_. _Tairachs Krieger_ SHALL use the same `untot` `summonCreature` selection and resource/domination defaults as _Skelettarius Totenherr_. Neither source SHALL imply that corpse placement or delayed readiness is automatically enforced.

#### Scenario: Tiergeist Krähenruf creates its source swarm

- **WHEN** _Krähenruf (Tiergeist)_ is examined in `_source`
- **THEN** it SHALL contain the reviewed timed fixed-source `summonCreature` payload and amplification

#### Scenario: Tairachs Krieger selects an undead creature

- **WHEN** _Tairachs Krieger_ is examined in `_source`
- **THEN** it SHALL contain a `summonCreature` payload restricted to `system.kreaturentyp: untot`
- **AND** its source SHALL retain the Skelettarius-equivalent manual beta limits

### Requirement: Reviewed Item-target spells author Item effect profiles

The `_source/` spell Items for _Bannschwert_ and _Adamantium Erzstruktur_ SHALL author reviewed Item-target Pre-Effects using [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) behavior. Their configured target restrictions, duration, provenance, and Mächtige-Magie scaling SHALL reflect the rule text. Unsupported optional choices SHALL remain legible for manual adjudication instead of being silently approximated.

#### Scenario: Bannschwert source profile

- **WHEN** the _Bannschwert_ source Item is examined or cast on an eligible owned weapon
- **THEN** it SHALL define a persistent Item-only `MAGISCH` damage-type override and an exact-weapon +2 banishment modifier
- **AND** its existing Mächtige-Magie weapon-range selection SHALL be retained

#### Scenario: Adamantium on a weapon

- **WHEN** _Adamantium Erzstruktur_ succeeds on one eligible owned weapon of at most 16 Stein without weight-extending modifications
- **THEN** that weapon's prepared hardness SHALL be doubled and its computed damage SHALL gain 2 plus 1 per selected Mächtige-Magie stage
- **AND** its source hardness and damage formula SHALL remain unchanged

#### Scenario: Adamantium on armor

- **WHEN** _Adamantium Erzstruktur_ succeeds on one eligible owned armor of at most 16 Stein without weight-extending modifications
- **THEN** that armor's prepared hardness SHALL be doubled and its prepared RS SHALL gain 1 plus 1 for every two selected Mächtige-Magie stages

#### Scenario: Adamantium expires

- **WHEN** the one-hour Item effect expires or is released
- **THEN** its Item-specific hardness, damage, and RS changes SHALL cease without changing another Item

### Requirement: Reviewed DH\* spells author limited duration buffs

The `_source/` [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) data for `Movimento Dauerlauf`, `Movimento Dauerlauf (Tiergeist)`, `Weg des Windes`, and `Lied des Wanderers` SHALL create duration-based [ActiveEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) with a semantic prepare-phase DH* multiplier. These data SHALL automate only the DH* bonus; their described general physical-exertion interval, obstacle bonus, listener eligibility, and other rules remain table-managed. Lied des Wanderers SHALL use `system.ziel: "Einzelperson"` and ordinary target selection rather than zone placement. Its visible `system.text` SHALL explain that it is treated as a single-target spell with no zone, that the GM decides which listener within four Schritt has the lowest DH including any tie, and that the spell benefits the one selected listener.

#### Scenario: Movimento variants and Weg des Windes

- **WHEN** either Movimento variant or Weg des Windes succeeds on one selected target
- **THEN** it SHALL grant factor 2 DH\*, factor 3 from two QS Mächtige Magie, and factor 4 from four or more QS
- **AND** the Movimento variants SHALL each use `baseDuration: 7680`, while Weg des Windes SHALL use `baseDuration: 23040`, all with owner-turn timing

#### Scenario: Lied des Wanderers

- **WHEN** Lied des Wanderers succeeds and the caster has selected one listener using ordinary target selection
- **THEN** that listener SHALL receive factor 2 DH\* for `baseDuration: 7680` with owner-turn timing
- **AND** no Mächtige-Magie-QS SHALL increase that factor
- **AND** the source Item SHALL have `system.ziel: "Einzelperson"` and a player-visible German rule note stating that no zone is created and assigning listener eligibility, lowest DH, and ties to the GM
- **AND** casting SHALL NOT create or resolve a zone

#### Scenario: No implicit secondary automation

- **WHEN** any of the four DH\* spells creates its bonus effect
- **THEN** that effect SHALL NOT create a generic physical-exertion counter, an obstacle-check modifier, or a zone effect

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

### Requirement: Every audited spell and liturgy source has a reviewed beta disposition

The system's coverage ledger SHALL identify every non-Zaubertrick [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) in the `zauberspruche-und-rituale` and `liturgien-und-mirakel` compendium sources by pack and stable `_id`. Every in-scope row SHALL record the reviewed rule, supported effect, manual remainder, source state, and validation evidence. The 75 entries classified as requiring new runtime logic SHALL be marked excluded and their source JSON SHALL remain unchanged. A change in classification from the 13 October 2026 feasibility audit for an in-scope entry SHALL include a rule and runtime justification. An entry SHALL NOT be marked complete solely because it was classified as feasible.

#### Scenario: Full source inventory is reconciled

- **WHEN** the two compendium `_source/` directories are inspected after the data pass
- **THEN** every non-Zaubertrick source Item SHALL have exactly one ledger row
- **AND** no ledger row SHALL refer to a missing or duplicate pack/ID
- **AND** the 75 excluded runtime-dependent source files SHALL remain unchanged

#### Scenario: A preliminary feasibility judgment changes

- **WHEN** full source wording or current runtime behavior disproves a preliminary ledger treatment
- **THEN** the reviewed treatment SHALL be updated with the exact rule and runtime evidence
- **AND** the source SHALL NOT receive an unsupported approximation merely to preserve the initial category count

### Requirement: Fully representable sources author their complete current-beta rule effect

Every ledger entry reviewed as `complete` SHALL author existing `system.preEffects`, `system.zone`, or both on its [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source as needed to deliver its full mechanical rule through the existing [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), selected Item, summon, or zone path. The authored data SHALL preserve the source's target kind, duration, resistance, and Mächtige scaling where applicable. Equal-looking variants SHALL be reviewed independently.

#### Scenario: An unconfigured complete candidate is cast

- **WHEN** a reviewed complete source such as _Attributo (Tiergeist)_ or _Rondras wundersame Rüstung_ succeeds against its selected target
- **THEN** its authored effect SHALL produce the rule's numeric outcome using the existing target and lifetime behavior
- **AND** no material rule clause SHALL be represented only by a misleading marker

#### Scenario: A source has a selected owned Item target

- **WHEN** a reviewed Item enchantment such as _Waffenweihe_ succeeds on a selected owned Item
- **THEN** the effect SHALL use the existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) target and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) path
- **AND** it SHALL NOT apply a global Actor bonus to unrelated Items

### Requirement: Partially representable sources expose only supported behavior

A `bounded-partial` source SHALL author only effects already expressible by the beta. The ledger and a concise German `Automatisierung:` paragraph appended to the source [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `system.text` SHALL name every material omitted rule and its manual handling while preserving the original rule wording. A single direct-damage effect SHALL NOT stand in for periodic damage; a global modifier SHALL NOT stand in for a conditional one; a marker SHALL NOT claim to enforce an action restriction. The existing Item and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) flow SHALL remain the delivery path for supported target effects.

#### Scenario: A mixed mechanical source is reviewed

- **WHEN** the source has one supported numeric clause and one unsupported conditional or timed clause
- **THEN** only the supported clause SHALL be automated
- **AND** the manual clause SHALL be visible in the source's `system.text` `Automatisierung:` paragraph and ledger

#### Scenario: No safe numeric slice exists

- **WHEN** a partial source's numerical effect cannot be scoped correctly with the current beta
- **THEN** it SHALL receive only an appropriate visible marker, or remain deferred with evidence if even a marker would misrepresent the rule

### Requirement: Narrative targets and areas receive truthful visible markers

Each reviewed narrative source with a persistent selected [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) target SHALL create a marker-only [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) on that Actor. An object-only source SHALL NOT claim an owned [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) marker where the current Item-target processor has no supported change or modifier to materialize; the ledger SHALL record it as manual. A narrative source with a persistent area SHALL use the existing [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) zone path when the rules describe an actual area; zone data SHALL NOT be inferred from casting range or descriptive radius alone. If the source's target is not selectable as a supported document, the ledger SHALL record the limitation and the source SHALL remain manual rather than placing a false marker. Marker-free or hint-only narrative sources SHALL remain without a persistent effect unless an item-level review establishes a rule-bearing target or area.

#### Scenario: Narrative effect has one chosen target

- **WHEN** a source such as _Bannbaladin_ succeeds on one selected Actor
- **THEN** that Actor SHALL receive a visible spell-named marker for the authored duration
- **AND** no numeric modifier or Zone SHALL be created solely from narrative wording

#### Scenario: Narrative effect is an area

- **WHEN** a reviewed persistent narrative area source succeeds and the user places its area
- **THEN** a visible [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) marker SHALL represent that area for the authored duration
- **AND** the marker SHALL not enforce behavior that the rules leave to the table

#### Scenario: Purely narrative source needs no marker

- **WHEN** a reviewed source such as _Rahjas geheiligter Wein_ has no rule-bearing target or persistent area
- **THEN** it SHALL remain without a Pre-Effect or Zone marker

### Requirement: Existing authored sources are preserved unless an evidenced gap is found

The reviewed `verify-existing` sources SHALL retain correct current behavior. Their [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source data SHALL change only for a documented, currently supportable rule gap; missing runtime behavior SHALL be recorded as manual or deferred. Existing source-data and E2E regression expectations SHALL be preserved unless the source rule or specification proves them incorrect.

#### Scenario: Existing source already matches the rule

- **WHEN** an authored source's Pre-Effect or Zone is correct for the current beta
- **THEN** its payload SHALL remain unchanged and the ledger SHALL reference validation evidence

#### Scenario: Existing source omits unsupported behavior

- **WHEN** an authored source has a remaining rule that needs new runtime logic
- **THEN** that behavior SHALL remain explicitly deferred rather than being simulated with an unrelated current effect
