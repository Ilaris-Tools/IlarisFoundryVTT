## Purpose

Custom ActiveEffect system with owner-scoped turn timing, DOT support, and AppV2 configuration dialog.

## Requirements

### Requirement: ActiveEffect document class

The system SHALL provide `IlarisActiveEffect` extending `ActiveEffect` with support for formula resolution (`@` references), owner-scoped turn timing guards, and DOT (damage-over-time) change processing.

#### Scenario: Formula resolution on apply

- **WHEN** an IlarisActiveEffect is applied with a change value containing `@` references (e.g., `@attributes.koerperkraft.value`)
- **THEN** the formula SHALL be resolved via `Roll.replaceFormulaData()` before calling `super.apply()`

#### Scenario: WS change triggers HP recalculation

- **WHEN** an IlarisActiveEffect modifies `system.attribute.ws` (Willenskraft)
- **THEN** the system SHALL recalculate the actor's HP after applying the effect

#### Scenario: Owner-scoped effect prevents core expiry

- **WHEN** `isExpiryEvent()` is called for an effect with `system.ilarisTiming.durationType === "ownerTurns"`
- **THEN** the method SHALL return `false`, preventing core Foundry from expiring the effect

#### Scenario: Owner-scoped effect prevents core duration decrement

- **WHEN** `updateDuration()` is called for an effect with `system.ilarisTiming.durationType === "ownerTurns"`
- **THEN** the method SHALL no-op, preventing core Foundry from independently decrementing `duration.turns`

### Requirement: ActiveEffect configuration dialog

The system SHALL provide `IlarisActiveEffectConfig` extending [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html) with exactly four uniquely identified tabs in this order: `Details`, `Dauer`, `Modifikatoren`, `Änderungen`. The `Dauer` tab SHALL expose both Ilaris timing and editable Core Foundry duration fields, with the Core fields clearly marked as having no effect on Ilaris Initiativephase mechanics. Tab names SHALL be the main headings, subgroup legends SHALL be inside fieldsets, and the submit footer SHALL remain outside scrollable tab content.

#### Scenario: Four tabs render

- **WHEN** an IlarisActiveEffect configuration sheet is opened
- **THEN** the sheet SHALL render exactly four tabs in the stated order with one label and one ID each

#### Scenario: Duration type selection

- **WHEN** the user configures Ilaris timing on the effect
- **THEN** the UI SHALL offer `Keine (Standard)`, `Eigener Zug` (`ownerTurns`) and `Unbegrenzt` (`infinite`)

#### Scenario: Expiry point selection

- **WHEN** `durationType` is `ownerTurns`
- **THEN** the UI SHALL offer `expiresOn` choices: `turnStart` (expires at beginning of owner's turn) and `turnEnd` (expires at end of owner's turn)

#### Scenario: Core duration remains editable

- **WHEN** the user edits `duration.value`, `duration.units` or `duration.expiry`, saves and reopens the effect
- **THEN** those [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) values SHALL persist and a visible note SHALL state that Ilaris mechanics use Initiativephasen instead

#### Scenario: Attribute key autocomplete

- **WHEN** editing an effect change key
- **THEN** the sheet SHALL provide a `<datalist>` of valid attribute keys by recursively walking all registered Actor TypeDataModel schemas

#### Scenario: Long original duration shows its Ilaris hour or day equivalent

- **WHEN** an owner-turn effect has `originalValue` greater than 100 Initiativephasen
- **THEN** the duration tab SHALL keep the exact editable Initiativephase value visible
- **AND** it SHALL render a supplementary German equivalent in hours when the value is below 23,040 Initiativephasen and in days when it is at least 23,040 Initiativephasen

#### Scenario: Long remaining duration shows its Ilaris hour or day equivalent

- **WHEN** an owner-turn effect has `remaining` greater than 100 Initiativephasen
- **THEN** the duration tab SHALL keep the exact editable Initiativephase value visible
- **AND** it SHALL render the same supplementary German hours/days equivalent for the current remaining value

#### Scenario: Short duration does not show a redundant equivalent

- **WHEN** an owner-turn effect has an original or remaining value of 100 Initiativephasen or fewer
- **THEN** the duration tab SHALL not render a supplementary hours/days value for that field

#### Scenario: Long tab content does not displace save action

- **WHEN** a user scrolls a long modifier or duration tab
- **THEN** the submit footer SHALL remain outside the scrolling content and each `<legend>` SHALL belong to a `<fieldset>`

### Requirement: Owner-scoped turn timing

The system SHALL decrement and expire finite `ownerTurns` effects only at the owning combatant's eligible phase of a forward Encounter transition. The prior combatant's completed turn-end phase SHALL resolve before the current combatant's entering turn-start phase. The authoritative GM SHALL process each transition once after the Combat update and SHALL NOT persist `_pendingExpiry` or `_pendingDurationChange` markers. The transition processor SHALL serialize overlapping notifications and SHALL ignore rewinds and duplicate notifications.

#### Scenario: turnStart effect advances at owner entry

- **WHEN** a combatant enters its turn with an active `turnStart` effect whose `remaining` exceeds one
- **THEN** the effect's `remaining` SHALL decrease once and persist directly
- **AND** effects owned by other combatants SHALL not advance.

#### Scenario: turnStart effect expires at owner entry

- **WHEN** a combatant enters its turn with an active `turnStart` effect whose `remaining` is one
- **THEN** the effect SHALL expire at that phase after any due final-phase consequence.

#### Scenario: turnEnd effect advances at owner completion

- **WHEN** a combatant completes its turn with an active `turnEnd` effect whose `remaining` exceeds one
- **THEN** the effect's `remaining` SHALL decrease once and persist directly without an intermediate pending-marker write.

#### Scenario: turnEnd effect expires at owner completion

- **WHEN** a combatant completes its turn with an active `turnEnd` effect whose `remaining` is one
- **THEN** its final due DOT and other owner-turn-end consequences SHALL resolve once before expiry
- **AND** no other combatant's `turnEnd` effect SHALL advance.

#### Scenario: Only the authoritative GM processes timing

- **WHEN** a non-GM or a second active GM receives the same Combat notification
- **THEN** that client SHALL not process Ilaris owner-turn timing.

#### Scenario: Rewind or duplicate transition is skipped

- **WHEN** Combat moves backward or reports a completed transition again
- **THEN** no duration, damage, condition, or expiry consequence SHALL repeat.

### Requirement: DOT (Damage Over Time) effects

The system SHALL support DOT effects using the `change.type === "dot"` change
type registered as a first-class Foundry V14 change type via
`foundry.data.fields.TypeDataField`. An active finite `ownerTurns` DOT SHALL
continue to resolve at the end of its owner's turn and use its normal timing
decrement/expiry lifecycle. An active infinite DOT owned by a passive Zone
application SHALL resolve once at the end of its owner's turn without setting
expiry flags, decrementing timing, or expiring. A DOT SHALL resolve supported
numeric or dice-formula values and its configured damage type through the
shared damage path before updating the owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html); its [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) result SHALL identify the source effect and rolled typed damage without claiming that the roll total equals the resulting wounds or exhaustion points. The valid DOT keys SHALL be exactly `system.gesundheit.wunden` and canonical `system.gesundheit.erschoepfung`; saved `system.gesundheit.erschoepfungen` SHALL remain a legacy alias for exhaustion. The configured damage type SHALL exist, be non-healing, and target the health pool designated by the key before the DOT mutates health. A missing damage type SHALL default to `PROFAN` only for a wound DOT if that type exists and targets wounds; a missing exhaustion type SHALL fail validation. For implementation, use the documented [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), and [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) APIs.

#### Scenario: DOT effect identification

- **WHEN** an effect has a `type === "dot"` change with the wound, singular exhaustion, or legacy plural exhaustion key
- **THEN** the change SHALL be identified as a DOT change
- **AND** an unrelated health or nested key SHALL NOT be identified as a supported DOT target

#### Scenario: Finite DOT damage application

- **WHEN** an active finite owner-turn effect with a valid DOT change reaches its
  documented owner-turn end processing
- **THEN** the DOT damage SHALL be applied to the owning actor and a ChatMessage SHALL be created documenting the tick
- **AND** its existing duration decrement and expiry behavior SHALL remain
  unchanged

#### Scenario: Infinite passive-Zone DOT tick

- **WHEN** an active passive-Zone-owned infinite DOT reaches its owner's turn
  end during forward combat progression
- **THEN** it SHALL apply exactly one DOT tick through the shared damage path
- **AND** its timing remaining value and Region-owned lifetime SHALL remain
  unchanged

#### Scenario: Formula and typed DOT damage

- **WHEN** a wound DOT has the formula `2W6+1W6` and damage type `PROFAN`
- **THEN** the system SHALL roll the formula and apply the resolved typed
  damage once
- **AND** it SHALL not add an unrolled formula string to actor health data

#### Scenario: Exhaustion DOT uses matching type

- **WHEN** a DOT uses the singular exhaustion key or saved plural alias and a configured damage type whose behavior targets exhaustion
- **THEN** an eligible tick SHALL apply through the shared damage path to `system.gesundheit.erschoepfung` and SHALL not update wounds

#### Scenario: Invalid DOT does not partially mutate health

- **WHEN** a DOT formula is invalid, its key is unsupported, its damage type is unavailable or healing, or its key and type target different health pools
- **THEN** the system SHALL issue a GM-facing warning
- **AND** it SHALL not partially update the actor's health data or post a damage-applied source message

#### Scenario: Source message reports rolled damage rather than health points

- **WHEN** a valid typed DOT roll resolves but the shared damage path awards fewer health points than the roll total after thresholds
- **THEN** the source message SHALL identify the effect, rolled value, and configured type without claiming that many wounds or exhaustion points were applied

### Requirement: Ilaris modifier data and configuration are available on effects

The system SHALL extend the custom ActiveEffect type data and
[ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html)
sheet to expose `system.ilarisModifiers` and the effect source classification
required by rule-aware modifiers. The configuration UI SHALL provide a
distinct German-labeled Ilaris-Modifikatoren section without altering the
native Foundry Changes tab.

#### Scenario: GM adds an Ilaris modifier in the effect configuration

- **WHEN** a GM opens an Ilaris ActiveEffect configuration sheet
- **THEN** the sheet SHALL allow the GM to add, edit, and remove declarative
  Ilaris modifiers including phase, target, value, stacking policy, source,
  and selectors

#### Scenario: Native change remains a native change

- **WHEN** a GM edits the core Changes tab of the same sheet
- **THEN** the edited entry SHALL remain in the ActiveEffect `changes` array
- **AND** it SHALL NOT implicitly create an `ilarisModifiers` entry

### Requirement: Main attributes use semantic modifiers exclusively

The system SHALL prevent a native ActiveEffect `changes` entry from directly
modifying a main-attribute path. The configuration UI and Pre-Effect processor
SHALL redirect an additive main-attribute change to a roll-phase semantic
`ilarisModifier` when its target can be mapped, and SHALL reject unsupported
main-attribute operations with a German validation message. The custom
ActiveEffect application logic SHALL skip a legacy direct main-attribute
change that bypassed those authoring paths.

#### Scenario: Additive GE change becomes a roll-only modifier

- **WHEN** a GM configures or generates an additive native change for the GE
  main-attribute path
- **THEN** the system SHALL store it as a semantic roll-phase GE modifier
- **AND** it SHALL NOT retain the direct main-attribute entry in `changes`

#### Scenario: Legacy direct main-attribute change cannot affect derived values

- **WHEN** an imported or legacy ActiveEffect contains a direct native GE or
  KK main-attribute change
- **THEN** IlarisActiveEffect SHALL not apply that native change
- **AND** it SHALL not alter any prepared attribute or derived value

### Requirement: Prepare-phase modifiers share the Actor effect lifecycle

The Ilaris Actor preparation flow SHALL resolve active `prepare` modifiers in
the documented
[Actor#applyActiveEffects](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#applyActiveEffects)
lifecycle after applicable native changes have been determined and before
dependent Ilaris derived values are calculated. It SHALL apply the result only
to prepared actor data and SHALL NOT persist an actor update during data
preparation.

#### Scenario: Prepared value reflects an active modifier

- **WHEN** an active effect has a matching prepare-phase GS modifier
- **THEN** the actor's prepared GS SHALL include the resolved modifier before
  the actor's derived values are consumed

#### Scenario: Main-attribute modifier is excluded from preparation

- **WHEN** an active effect has a semantic prepare request for a main
  attribute such as GE or KK
- **THEN** the ActiveEffect preparation integration SHALL reject or redirect it
  to roll-phase resolution
- **AND** it SHALL NOT alter the prepared attribute or derived values

#### Scenario: Core priority remains effective

- **WHEN** native changes with Foundry modes and priorities coexist with
  prepare-phase Ilaris modifiers
- **THEN** native changes SHALL retain Foundry's documented handling
- **AND** the semantic modifier result SHALL be applied only in its defined
  Ilaris preparation step

### Requirement: ActiveEffects can expose a source-linked opposed escape action

The system SHALL expose a visible `Befreiungsprobe` action for an embedded ActiveEffect with `system.ilarisEnding.type: "opposedEscape"`. The ending data SHALL identify the source Actor by UUID and SHALL be limited to the supported GE/KK opposed escape configuration. Effects without that ending SHALL retain their existing effect-row behavior.

#### Scenario: The affected actor starts an escape attempt

- **WHEN** the affected actor activates `Befreiungsprobe` on an eligible opposed-escape effect
- **THEN** the system SHALL offer GE and KK with their current PW values
- **AND** it SHALL associate the resulting attempt with that exact effect

### Requirement: Opposed escape resolves through a source counter-check

After the affected actor submits an opposed escape roll, the system SHALL send a whispered counter-check prompt to a controlling user of the persisted source Actor, or to an active GM if none is available. A successful escape SHALL remove only the linked effect using [Actor#deleteEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#deleteEmbeddedDocuments).

#### Scenario: Successful escape removes only its own hold

- **WHEN** an affected actor wins the counter-check for one opposed-escape effect while another hold effect is also active
- **THEN** the system SHALL delete only the effect linked to that escape attempt
- **AND** the other hold effect SHALL remain active

#### Scenario: Failed escape preserves the effect

- **WHEN** the affected actor does not win the opposed counter-check
- **THEN** the linked effect SHALL remain active

### Requirement: Escape prompts validate their persisted context

The system SHALL validate the target Actor, effect ID, ending type, source Actor UUID, and single-use interaction identity before resolving an escape prompt. It SHALL reject a stale, duplicated, or mismatched prompt without deleting an effect.

#### Scenario: A duplicate prompt cannot remove an effect twice

- **WHEN** a previously resolved escape prompt is activated again
- **THEN** the system SHALL reject the prompt
- **AND** it SHALL not delete any ActiveEffect

### Requirement: Condition-source timing is independent per source

The owner-turn timing lifecycle SHALL reduce and remove timed condition sources independently, without using a condition effect's global duration to delete other sources. It SHALL use the existing documented [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) embedded-document update/delete methods for the resulting ledger mutation.

#### Scenario: Timed source expires while another source remains

- **WHEN** an owner-turn source on a condition reaches its configured expiry
- **AND** the condition has another active source
- **THEN** the system SHALL remove only the expired source
- **AND** the condition ActiveEffect SHALL remain active

#### Scenario: Timed source is final source

- **WHEN** an owner-turn source is the final source on a condition and reaches its configured expiry
- **THEN** the system SHALL delete the condition ActiveEffect at its configured expiry point

### Requirement: ActiveEffects retain passive Zone provenance

The system SHALL store passive Zone ownership separately from ordinary supernatural spell-cast provenance in `flags.ilaris`. A passive Zone effect SHALL retain its Region ID, Region application identity, target Token ID, spell UUID, and Pre-Effect index so that only its owning Region lifecycle can remove it.

#### Scenario: Passive Zone provenance is available after reload

- **WHEN** a passive Zone ActiveEffect is persisted and the Scene or Actor reloads
- **THEN** the effect SHALL retain its passive marker and complete Region/token ownership fields
- **AND** the lifecycle service SHALL be able to identify it without relying on in-memory state

### Requirement: Passive Zone effects bypass ordinary spell-recast replacement

The optional Foundry supernatural-stacking mode SHALL continue to replace ordinary repeated spell applications, but it SHALL NOT replace a passive Zone application merely because another Region shares its spell UUID.

#### Scenario: Second passive Region does not replace the first

- **WHEN** two passive Regions created from the same spell affect the same Actor while Foundry stacking is enabled
- **THEN** the Actor SHALL retain one passive ActiveEffect from each Region

### Requirement: Zone-origin effect context

ActiveEffects created by persistent zone triggers SHALL retain the originating Region identity, source spell UUID, application identity, and triggering token context in Ilaris flags. The existing `ActiveEffect` document and `Actor` embedded-document APIs SHALL be used: [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html).

#### Scenario: Zone effect records origin

- **WHEN** a persistent zone creates an ActiveEffect after a failed resistance
- **THEN** its Ilaris flags SHALL identify the zone Region, spell, application, and triggering token

#### Scenario: Zone expiry removes future triggers

- **WHEN** the originating Region is deleted or expires
- **THEN** no new ActiveEffect or resistance prompt SHALL be created from that zone

### Requirement: Foundry duration warning is visually and accessibly distinct

The [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) duration editor SHALL identify Core duration fields as outside Ilaris initiative-phase timing with warning text and an accessible icon using theme-aware styling.

#### Scenario: User views the duration tab

- **WHEN** a user opens an Ilaris ActiveEffect duration tab in a light or dark theme
- **THEN** the Foundry-duration notice SHALL be visibly marked as a warning
- **AND** its text SHALL explain that Foundry and modules can still use those fields.

## Data Model

### IlarisActiveEffectDataModel (`system.ilarisTiming`)

| Field          | Type        | Description                                          |
| -------------- | ----------- | ---------------------------------------------------- |
| `durationType` | StringField | `"ownerTurns"` or `"infinite"`                       |
| `expiresOn`    | StringField | `"turnStart"` or `"turnEnd"` (only for `ownerTurns`) |
| `remaining`    | NumberField | Turns remaining (decremented on owner's turn)        |
| `original`     | NumberField | Original value for display/reference                 |

### DOT Changes

DOT changes use core `ActiveEffectChange` with `type: "dot"` and `key` starting with `system.gesundheit.wunden` or `system.gesundheit.erschoepfungen`.

## Cross-References

- [combat](../combat/spec.md) — Combat hooks that trigger turn timing processing
- [actor-sheets](../actor-sheets/spec.md) — Actor data models that provide attribute keys for autocomplete
