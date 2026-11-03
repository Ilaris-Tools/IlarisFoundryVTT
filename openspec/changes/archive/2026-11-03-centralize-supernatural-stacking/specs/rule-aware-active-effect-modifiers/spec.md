## MODIFIED Requirements

### Requirement: Native ActiveEffects store semantic Ilaris modifiers

An Ilaris [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL store context-sensitive rule modifiers in `system.ilarisModifiers`, separately from Foundry's native `changes` array. Each modifier SHALL declare its `phase` (`prepare` or `roll`), canonical target, additive value, and optional selector. No modifier SHALL store a local `stacking` field after the pre-release source and world migration. A selector SHALL support at least `fertigkeit`, `talent`, and `situation`; an omitted selector dimension SHALL match every value of that dimension. A `situation` selector SHALL match any tag in the dialog's expanded condition set. A modifier needing non-numeric magnitude comparison SHALL declare `comparisonValue`.

#### Scenario: Core and semantic changes coexist

- **WHEN** an ActiveEffect contains both a native `changes` entry and `system.ilarisModifiers`
- **THEN** Foundry SHALL process the native change normally
- **AND** the Ilaris resolver SHALL process only the semantic modifier without duplicating either contribution.

#### Scenario: Selector limits a bonus to one skill

- **WHEN** a roll-phase modifier targets AT and selects `fertigkeit: ["Klingenwaffen"]`
- **THEN** it SHALL match an attack made with Klingenwaffen and SHALL NOT match another Fertigkeit.

#### Scenario: Contextual advantage applies in a social duel

- **WHEN** an ordinary modifier selects Einschüchtern and Überreden and `situation: ["sozialesDuell"]`
- **THEN** it SHALL add during that situation and SHALL NOT be a supernatural competitor.

#### Scenario: Specific contextual tag retains its parent match

- **WHEN** the dialog supplies `sozialesDuellAbwartend` with the expanded `sozialesDuell` parent tag
- **THEN** selectors for either SHALL match according to their selector.

### Requirement: Resolver selects competing supernatural components by context

The system SHALL resolve modifiers from [Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects), using one output context and comparison group at a time. Semantic targets eligible for one skill or attribute roll SHALL form one comparison group; TP and Waffenschaden SHALL share a damage group. Every matching ordinary contribution SHALL add. In Ilaris mode, the strongest positive and strongest negative matching components from supernatural effects SHALL each be selected by world policy, without reading a local stacking value. Components from the same or different ActiveEffects SHALL compete by `comparisonValue` or their linear value. The ledger SHALL identify selected and suppressed components. Foundry mode SHALL add all matching semantic modifiers.

#### Scenario: Specific supernatural component wins inside one effect

- **WHEN** a supernatural ActiveEffect grants +1 AT generally and +2 AT for Klingenwaffen
- **THEN** the Klingenwaffen attack SHALL get +2, not +3, while another skill can get +1.

#### Scenario: Stronger overlapping effect suppresses only its overlap

- **WHEN** supernatural +4 AT generally and +8 AT for Klingenwaffen match a Klingenwaffen attack
- **THEN** +8 SHALL apply instead of +4, and +4 SHALL remain available in non-overlapping contexts.

#### Scenario: Ordinary contribution survives supernatural suppression

- **WHEN** +2 ordinary, +4 supernatural, and +8 supernatural match one output
- **THEN** Ilaris mode SHALL resolve +10.

#### Scenario: Strongest positive and negative contributions both apply

- **WHEN** supernatural +8, -3, and -5 match
- **THEN** +8 and -5 SHALL apply and the supernatural total SHALL be +3 before ordinary additions.

#### Scenario: Dice comparison uses expected value

- **WHEN** a competing linear `2W6` value is present
- **THEN** its comparison magnitude SHALL be 7 unless `comparisonValue` overrides it.

#### Scenario: Damage comparison ignores later maneuvers

- **WHEN** +3 TP and +2 Waffenschaden compete before a later maneuver changes weapon damage
- **THEN** +3 SHALL win from raw effect magnitudes and the maneuver SHALL NOT alter the comparison.

#### Scenario: General and talent targets overlap on one supernatural roll

- **WHEN** a Zähigkeit check matches supernatural +1 `probe` for Selbstbeherrschung and +10 `talent` for Zähigkeit
- **THEN** the result SHALL be +10 and the ledger SHALL suppress +1.

#### Scenario: The ordinary component still adds on the same roll

- **WHEN** that +1 general component is ordinary and +10 talent is supernatural
- **THEN** the result SHALL be +11 and the ordinary contribution SHALL remain selected.

#### Scenario: General bonus remains on a roll without talent

- **WHEN** no talent is selected and only +1 general probe matches
- **THEN** the result SHALL be +1.

#### Scenario: Migrated supernatural effects use the world rule

- **WHEN** two migrated supernatural effects overlap in Ilaris mode
- **THEN** only the strongest component of each sign SHALL contribute.

## ADDED Requirements

### Requirement: Pre-release spell and effect data are fully migrated

Before release, all affected compendium source and test-world [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) documents SHALL be migrated through source JSON and Foundry Document APIs so no semantic modifier in a spell, form, maneuver, or effect retains a local `stacking` key. The runtime SHALL not include a legacy reader or migration branch.

#### Scenario: Audit after migration

- **WHEN** the source packs are rebuilt and the pre-release test world is migrated
- **THEN** source, packed Items, owned spells, and Actor/Item ActiveEffects SHALL contain zero local semantic stacking keys.
