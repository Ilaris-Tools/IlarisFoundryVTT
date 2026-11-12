## Purpose

Define declarative Ilaris rule modifiers on native Foundry ActiveEffects and
resolve their context-sensitive stacking without disabling whole effects.

## Requirements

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

### Requirement: All Vorteile are permanently additive

The system SHALL treat an Ilaris modifier originating from any Vorteil,
including magical and karmic Vorteile, as ordinary additive behavior. It SHALL
never allow that modifier to participate in supernatural strongest-effect
selection while it remains active.

#### Scenario: Magical Vorteil adds to a supernatural modifier

- **WHEN** a character has an active magical or karmic Vorteil modifier and a
  matching supernatural modifier
- **THEN** the Vorteil modifier SHALL add to the resolved result
- **AND** it SHALL not be suppressed or selected as a supernatural candidate

### Requirement: Semantic main-attribute modifiers are roll-only

A semantic modifier for a main attribute such as KK or GE SHALL resolve only
for a probe that uses that attribute. It SHALL NOT change the prepared Actor
attribute path and SHALL NOT implicitly change a derived value that depends on
the attribute.

#### Scenario: GE bonus affects a matching skill check but not GS

- **WHEN** an active effect grants a semantic +2 GE modifier and a skill check
  uses GE
- **THEN** the skill check SHALL use the +2 resolved GE contribution
- **AND** the actor's prepared GE and derived GS values SHALL remain unchanged

#### Scenario: GE bonus does not affect a non-GE check

- **WHEN** the same active effect is present and a skill check does not use GE
- **THEN** the semantic GE modifier SHALL NOT contribute to that skill check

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

### Requirement: Suppression is component-local and reversible

The resolver SHALL NOT set `disabled`, `isSuppressed`, or a persisted
equivalent on an ActiveEffect merely because one of its modifiers loses a
comparison. It SHALL return resolved contributions and optional suppression
metadata for the current preparation or roll only.

#### Scenario: Expiry restores a weaker effect

- **WHEN** the strongest applicable übernatürlicher effect expires
- **THEN** a previously weaker active effect SHALL contribute again without
  requiring an update to that effect document

#### Scenario: Unrelated component remains effective

- **WHEN** an effect loses the comparison for AT but has another matching
  ordinary or non-overlapping modifier
- **THEN** the unrelated modifier SHALL continue to resolve normally

### Requirement: Foundry stack mode bypasses Ilaris suppression

When the world uses Foundry stack mode, the resolver SHALL add every matching
active Ilaris modifier according to its normal additive mode and SHALL NOT
select a strongest übernatürlicher contribution.

#### Scenario: Mode change takes effect for existing effects

- **WHEN** a GM changes the world from Ilaris rule mode to Foundry stack mode
- **THEN** two existing competing übernatürliche effects SHALL both add on the
  next preparation or roll
- **AND** no ActiveEffect document SHALL need to be recreated

### Requirement: Semantic prepare modifiers support MR

The semantic modifier model SHALL support canonical target `mr` for
Magieresistenz. The Actor preparation lifecycle SHALL resolve matching
prepare-phase MR modifiers through
[Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects)
and add the result only to prepared `system.abgeleitete.mr` data.

#### Scenario: Semantic MR modifies prepared MR

- **WHEN** an active effect has a matching prepare-phase `mr` modifier
- **THEN** the actor's prepared `system.abgeleitete.mr` SHALL include its
  resolved contribution
- **AND** the system SHALL NOT persist an actor update during preparation

#### Scenario: Ilaris mode selects strongest MR components

- **WHEN** matching supernatural MR modifiers with `strongest-supernatural`
  provide `+4`, `+2`, and `-3`
- **THEN** Ilaris mode SHALL apply `+4` and `-3`
- **AND** it SHALL suppress the `+2` component without disabling its effect

#### Scenario: Foundry mode adds MR components

- **WHEN** the world uses Foundry stack mode and matching supernatural MR
  modifiers provide `+4` and `+2`
- **THEN** prepared MR SHALL include `+6`

### Requirement: Linear semantic modifier formulas support W3, W6, and W20

The semantic modifier parser SHALL accept additive, linear W3, W6, and W20
dice terms with optional numeric offsets. It SHALL calculate expected values
using 2 per W3, 3.5 per W6, and 10.5 per W20 term and SHALL continue to reject
unsupported syntax.

#### Scenario: W20 modifier parses and compares by expected value

- **WHEN** a semantic modifier value is `+1W20+2`
- **THEN** the parser SHALL retain `+1W20` as its dice formula
- **AND** it SHALL calculate expected value 12.5

#### Scenario: W3 modifier parses with other supported terms

- **WHEN** a semantic modifier value is `2W3+1W6-4`
- **THEN** the parser SHALL accept all three additive terms
- **AND** it SHALL calculate expected value 3.5

#### Scenario: Unsupported dice remain rejected

- **WHEN** a semantic modifier value contains a non-supported die such as `1W8`
- **THEN** the parser SHALL reject the value as unsupported

### Requirement: Active Effect modifier editor offers validated selectors

The [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html) SHALL offer searchable Fertigkeit and Talent choices from configured Item [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) results, and Situation choices from the registered situation definitions. It SHALL support multiple selected values per dimension and SHALL persist the existing selector arrays. The editor SHALL reject newly entered unknown choices but SHALL display and preserve legacy unknown saved values until explicitly removed.

#### Scenario: Select and save several values

- **WHEN** an author selects two known skills and a registered situation and saves an Active Effect
- **THEN** the effect SHALL store those canonical values in the existing `selector.fertigkeit` and `selector.situation` arrays
- **AND** the selected values SHALL be visible when reopened

#### Scenario: Unknown new input

- **WHEN** an author types a value absent from the available list and activates Add
- **THEN** the value SHALL not be added or persisted
- **AND** the editor SHALL show a comprehensible warning

#### Scenario: Legacy unknown saved selector

- **WHEN** an Active Effect already contains a selector value absent from the current configured catalogs
- **THEN** the editor SHALL show that value as unknown
- **AND** a save without removing it SHALL preserve it

### Requirement: Modifier source and roll targets are explained in the editor

The editor SHALL display source ID `ordinary` as `Profan` and retain that persisted ID and its additive semantics. It SHALL explain that a `probe` target applies to a general roll including a roll with a selected talent, while a `talent` target applies only to a roll with a selected talent. It SHALL keep the current Ilaris stacking behavior unchanged.

#### Scenario: Existing ordinary source

- **WHEN** an author opens and saves an Active Effect with `system.ilarisSource = "ordinary"`
- **THEN** the editor SHALL display `Profan`
- **AND** the stored source SHALL remain `ordinary`

#### Scenario: Author compares Probe and Talent targets

- **WHEN** the author reviews target choices and help text
- **THEN** the scope of each target SHALL be distinguishable without inspecting code
- **AND** selecting either target SHALL retain its existing `probe` or `talent` identifier

### Requirement: Pre-release spell and effect data are fully migrated

Before release, all affected compendium source and test-world [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) documents SHALL be migrated through source JSON and Foundry Document APIs so no semantic modifier in a spell, form, maneuver, or effect retains a local `stacking` key. The runtime SHALL not include a legacy reader or migration branch.

#### Scenario: Audit after migration

- **WHEN** the source packs are rebuilt and the pre-release test world is migrated
- **THEN** source, packed Items, owned spells, and Actor/Item ActiveEffects SHALL contain zero local semantic stacking keys.

### Requirement: Semantic selectors distinguish direct attributes from skills

The shared resolver over [Actor#allApplicableEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#allApplicableEffects) SHALL allow an optional `selector.probeKind` restricting a modifier to direct attribute checks or Fertigkeit checks. Dialogs SHALL pass the actual roll kind. An absent selector SHALL retain existing matching behavior. This filter SHALL apply before supernatural competition in either world mode.

#### Scenario: Attributo MU components do not overlap

- **WHEN** one ActiveEffect has a +2 MU modifier selected for direct attribute checks and a +1 Probe modifier selected for MU-based Fertigkeit checks
- **THEN** a direct MU check SHALL match only +2 and a matching Fertigkeit check SHALL match only +1.

#### Scenario: Existing unrestricted modifier still matches

- **WHEN** an existing modifier has no `probeKind` selector
- **THEN** its matching behavior SHALL remain unchanged.

### Requirement: Armed snapshots participate in attack modifier stacking

An eligible armed attack snapshot SHALL be adapted as an ephemeral semantic AT candidate in the existing Ilaris modifier resolver. Its candidate SHALL retain its effect source identity and source name and SHALL be evaluated in a context that includes the attack type (`melee` or `ranged`) and available attack skill/talent. In Ilaris mode, armed supernatural candidates SHALL compete under the existing strongest positive and strongest negative policy; ordinary candidates SHALL remain additive. In Foundry mode, all matching candidates SHALL follow the configured additive behavior. The selected/suppressed ledger SHALL report armed source and status. Suppression SHALL be transient and component-local: it SHALL NOT mutate, disable, or persist suppression on the source ActiveEffect, and SHALL NOT alter the armed charge or damage lifecycle.

#### Scenario: Strongest positive and negative armed candidates are selected

- **WHEN** multiple armed supernatural AT candidates of positive and negative values match one attack in Ilaris mode
- **THEN** the strongest positive and strongest negative candidates SHALL be selected according to the existing policy
- **AND** other matching candidates SHALL be reported as suppressed in the ledger

#### Scenario: Ordinary armed AT adds alongside supernatural AT

- **WHEN** an ordinary armed AT candidate and a supernatural AT candidate match one attack in Ilaris mode
- **THEN** the ordinary candidate SHALL remain selected additively
- **AND** only the supernatural candidate SHALL participate in strongest-effect selection

#### Scenario: Foundry mode adds armed candidates

- **WHEN** multiple armed AT candidates match an attack in Foundry stacking mode
- **THEN** all matching candidates SHALL be selected additively
- **AND** the resolver SHALL report each source once in its ledger

#### Scenario: Attack type context reaches candidate matching

- **WHEN** melee or ranged dialog resolves an armed snapshot
- **THEN** the resolver SHALL receive the corresponding attack type in its context
- **AND** a candidate SHALL not match a different attack type

#### Scenario: Suppression is not persisted

- **WHEN** an armed AT candidate is suppressed for one attack
- **THEN** suppression SHALL be represented only in that attack's resolver result
- **AND** the source ActiveEffect's enabled state and stored data SHALL remain unchanged
