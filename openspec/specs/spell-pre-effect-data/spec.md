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
SHALL define a permanent `selectedTarget` summon using the reviewed Skelett
creature source and an activation delay of two global initiative phases.

#### Scenario: Krähenruf has a complete timed summon source

- **WHEN** _Krähenruf_ and _Krähenschwarm_ are examined in compendium `_source/`
- **THEN** the spell SHALL reference the creature source by UUID with a 16-phase timed actor-summon pre-effect
- **AND** the source SHALL contain WS 3, Koloss I, INI 6, GS 8, VT 3, RW 2, AT 10, TP `2W6–2`, and Zusätzliche AT I before its configured amplification

#### Scenario: Skelettarius has a permanent delayed undead source

- **WHEN** _Skelettarius Totenherr_ is examined in compendium `_source/`
- **THEN** it SHALL reference the reviewed Skelett source by UUID with permanent selected-target placement
- **AND** it SHALL configure an activation delay of two initiative phases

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

#### Scenario: Anti-magic outcome is transparently player-managed

- **WHEN** a generic anti-magic form succeeds
- **THEN** cast output SHALL identify the selected form and its configured profile
- **AND** no misleading automatic reaction, zone, target-effect, or entity outcome SHALL be created
