## Purpose

Reusable charged supernatural effects which apply to a later eligible weapon attack.

## Requirements

### Requirement: Armed combat effect definition and lifecycle

An übernatürlich pre-effect MAY declare `armedCombat` with the legacy serialized `nextSuccessfulAttack` trigger, scope (`melee`, `ranged`, or `any`), an attack or damage contribution, bounded integer inputs, and optional charges. The editor SHALL describe this as the next matching attack. An optional attack-bonus amplification SHALL add its configured numeric bonus per purchased Mächtige QS without increasing charges unless charge amplification is separately configured. Matching attacks SHALL snapshot the effect, consume one charge after every outcome, and apply armed damage only on a confirmed hit. Creation and removal SHALL use [Actor embedded-document APIs](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) for [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html).

#### Scenario: Miss consumes without damage

- **WHEN** a matching armed attack misses or is successfully defended
- **THEN** its effect SHALL lose one charge and SHALL not add armed damage

#### Scenario: Final charge retains hit damage

- **WHEN** a matching attack hits with the final charge
- **THEN** the snapshot damage SHALL remain in that attack's Foundry-evaluable damage roll and the source ActiveEffect SHALL be removed

#### Scenario: Authored W dice evaluate as Foundry dice

- **WHEN** a confirmed hit adds five units of an armed `W6` damage contribution
- **THEN** the resulting Foundry Roll SHALL evaluate a five six-sided-dice addend (equivalent to `5d6`) without a string-term error

#### Scenario: Attack bonus amplification is independent

- **WHEN** a pre-effect with base +4 AT and +2 attack amplification is cast with two purchased Mächtige QS and one unamplified charge
- **THEN** the armed attack SHALL receive +8 AT and show one charge
- **AND** the next matching attack SHALL consume that charge regardless of outcome

#### Scenario: Legacy trigger label

- **WHEN** a user edits an armed pre-effect that stores `nextSuccessfulAttack`
- **THEN** the editor SHALL call it the next matching attack while preserving the stored trigger key

### Requirement: Cast-time inputs are independent

Submitted armed input values SHALL be normalized and persisted in the generated ActiveEffect without changing the source Item.

#### Scenario: Bounded input is clamped

- **WHEN** a `0..8` input receives a value above eight
- **THEN** the stored value and resulting per-unit damage SHALL use eight

### Requirement: Charged armed effects resolve only their configured attack scope

Melee and ranged combat SHALL snapshot matching armed effects before the attack
roll and resolve only that snapshot. An effect transferred from an owned Item
and configured for source-Item-only matching SHALL be included only when that
same owned Item is used for the attack. Ordinary actor-level armed effects
retain their existing scope behavior.

#### Scenario: Transferred source-Item effect ignores another weapon

- **WHEN** an Actor has a charged transferred effect from a summoned ranged
  weapon and attacks with another ranged weapon
- **THEN** the transferred effect SHALL not be included in the snapshot
- **AND** its charge SHALL remain unchanged

### Requirement: Charged armed effects consume on attack resolution

Matching charged armed effects SHALL expend one charge after every matching
attack resolution, including misses and successful defenses. Attack-derived
damage SHALL be added only for a confirmed hit. An effect configured with
`onExhaust: "deleteOwningItem"` SHALL delete its owning summoned Item and its
linked owner-turn marker when its final charge is expended.

#### Scenario: Final charge removes the owning summon

- **WHEN** a one-charge transferred `deleteOwningItem` effect is consumed by
  its owning summoned weapon's eligible attack
- **THEN** the system SHALL remove the owned Item and its linked marker
- **AND** it SHALL not remove another summoned Item or marker

### Requirement: Resolved armed attack state is visible on its ActiveEffect

An [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) with `system.ilarisArmedCombat` SHALL show its trigger, eligible attack scope, resolved attack bonus, optional attack damage, and current remaining charges on the effect configuration sheet. The summary SHALL distinguish this armed contribution from generic Ilaris modifiers.

#### Scenario: Falkenauge effect can be inspected

- **WHEN** a player opens the generated Falkenauge ActiveEffect before attacking
- **THEN** the effect sheet SHALL visibly show its ranged scope, AT bonus, next matching attack trigger, and one remaining charge

### Requirement: Falkenauge variants work through the ranged attack flow

A matching ranged attack by an [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) carrying a Falkenauge Meisterschuss `(Tiergeist)` armed [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL include the resolved AT bonus as a candidate in the contextual modifier ledger and consume one charge after the attack resolves, whether hit or defended, even if the contribution is suppressed. Existing ordinary Falkenauge behavior SHALL remain valid.

#### Scenario: Tiergeist ranged attack consumes its bonus

- **WHEN** an Actor with one `(Tiergeist)` Falkenauge charge makes an eligible ranged attack and its bonus is selected by the stacking rules
- **THEN** the visible attack result SHALL include the authored AT bonus and the charge SHALL be consumed once

#### Scenario: Wrong attack scope preserves charge

- **WHEN** the Actor makes a melee attack while carrying a ranged-only Falkenauge charge
- **THEN** that attack SHALL receive no Falkenauge bonus and SHALL leave the charge intact

#### Scenario: Defender-owned resolution spends an attacker-owned charge

- **GIVEN** different active players own the attacker and defender Actors
- **WHEN** the defender resolves a matching armed attack using a weapon, Akrobatik, or no defense
- **THEN** the attacker's authorized client SHALL consume the charge exactly once
- **AND** the defender client SHALL NOT directly update the attacker's Actor

### Requirement: Armed combat summary is limited to meaningful armed effects

The ActiveEffect configuration sheet SHALL show the armed-combat summary only when `system.ilarisArmedCombat` contains meaningful armed-effect data. An empty default payload SHALL NOT cause the summary to appear. The attack preview SHALL show eligible armed contributions in the ordinary modifier ledger as selected or suppressed source rows under the configured stacking rules.

#### Scenario: Ordinary effect hides the armed summary

- **WHEN** an ActiveEffect has the default empty `system.ilarisArmedCombat` object
- **THEN** its configuration sheet SHALL NOT show the `Bewaffneter Kampfeffekt` summary

#### Scenario: Armed effect summary remains available

- **WHEN** an ActiveEffect contains a configured armed trigger, scope, bonus, charge, or damage contribution
- **THEN** its configuration sheet SHALL show the armed-combat summary with the resolved fields

#### Scenario: Selected ranged bonus is visible in preview

- **WHEN** an Actor's matching armed +4 ranged bonus is selected by the configured stacking rules
- **THEN** the preview SHALL identify its source in the modifier ledger
- **AND** its preview total and displayed roll formula SHALL include that +4 exactly once

### Requirement: Armed attack bonuses use the contextual modifier ledger

Each eligible armed effect captured in the attack-start snapshot SHALL be represented as an ephemeral AT contribution in the same context-sensitive resolver and selected/suppressed ledger as ordinary `ilarisModifiers`. The resolver context SHALL identify `melee` or `ranged` attack type and retain the available weapon skill/talent context. Armed candidates SHALL follow the configured Ilaris supernatural stacking or Foundry additive mode. The attack dialog SHALL use the ordinary modifier row/source naming conventions, show applied and suppressed AT candidates with their source and status, and present one AT subtotal/total without a duplicate armed row. The effect configuration sheet SHALL show the configured bonus and lifecycle facts, including one-use trigger, attack scope/source-item restriction, remaining charges, and hit-only damage, and explain that actual stacking is determined by the matching attack context. Since that sheet has no concrete attack context or competing-effect set, it SHALL NOT claim to display a selected/suppressed attack-time ledger or total. Neither sheet nor dialog SHALL claim that armed effects are absent from the modifier list.

Suppression of an armed candidate SHALL affect only its numeric AT contribution. It SHALL NOT cancel the attack's eligibility, prevent charge consumption, suppress hit-only damage, or change exhaustion cleanup. The existing armed trigger lifecycle remains: snapshot before the attack roll; optionally match only the originating source Item; a wrong attack scope or source Item does not consume a charge; every eligible matching attack consumes exactly one charge after resolution, including miss or successful defense; damage applies only on confirmed hit; and configured `onExhaust` owning-item and linked-marker deletion remains intact. An eligible charged effect SHALL consume its charge even when its numeric bonus is suppressed by a stronger supernatural contribution. The attack-start snapshot SHALL remain authoritative throughout the resolution and SHALL be processed at most once.

#### Scenario: Armed and ordinary supernatural attack bonuses compete in Ilaris mode

- **WHEN** an attack-start armed supernatural AT bonus and another matching supernatural AT modifier resolve in Ilaris mode
- **THEN** the strongest positive and strongest negative supernatural components SHALL be selected by the normal resolver policy
- **AND** the attack rows SHALL identify the applied and suppressed source contributions and show one total

#### Scenario: Armed bonuses use Foundry additive mode

- **WHEN** matching armed and ordinary modifiers resolve while Foundry stacking mode is configured
- **THEN** all eligible matching AT contributions SHALL be added according to the existing Foundry mode
- **AND** the ledger and attack total SHALL include each contribution exactly once

#### Scenario: Attack type constrains the armed context

- **WHEN** an armed effect is configured for melee, ranged, or any attacks
- **THEN** the resolver context SHALL contain the current melee or ranged attack type
- **AND** only the effect's already-matched eligible snapshot contribution SHALL enter that attack's ledger

#### Scenario: Suppressed armed bonus still consumes its matching charge

- **WHEN** a charged armed supernatural AT candidate matches the attack but loses to a stronger same-sign supernatural candidate
- **THEN** the candidate SHALL appear as suppressed and SHALL NOT change the resolved AT total
- **AND** exactly one charge SHALL be consumed after that attack resolves

#### Scenario: Suppression does not change a matching miss lifecycle

- **WHEN** a matching attack misses or is successfully defended and its armed AT candidate was suppressed
- **THEN** exactly one charge SHALL be consumed
- **AND** armed damage SHALL NOT be applied

#### Scenario: Suppressed AT candidate does not suppress hit damage or exhaustion cleanup

- **WHEN** a matching attack hits with an armed AT candidate suppressed and the final charge triggers `onExhaust: deleteOwningItem`
- **THEN** snapshot damage SHALL still apply to that hit
- **AND** the charge SHALL be consumed once and the owning Item and linked marker SHALL be removed according to the configured lifecycle

#### Scenario: Wrong scope or source item leaves charge intact

- **WHEN** an attack has a different scope or uses a different Item from a source-item-only armed effect
- **THEN** the effect SHALL not enter the attack snapshot or modifier ledger
- **AND** its charge SHALL remain unchanged

#### Scenario: Attack-start snapshot is not re-read or double-consumed

- **WHEN** attack resolution evaluates the same snapshotted armed effect through dialog refresh and final outcome handling
- **THEN** its numeric contribution SHALL come from the attack-start snapshot
- **AND** its lifecycle SHALL consume the charge no more than once
