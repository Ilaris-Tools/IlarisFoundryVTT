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

A matching ranged attack by an [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) carrying a Falkenauge Meisterschuss `(Tiergeist)` armed [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL receive the resolved AT bonus and consume one charge after the attack resolves, whether hit or defended. Existing ordinary Falkenauge behavior SHALL remain valid.

#### Scenario: Tiergeist ranged attack consumes its bonus

- **WHEN** an Actor with one `(Tiergeist)` Falkenauge charge makes an eligible ranged attack
- **THEN** the visible attack result SHALL include the authored AT bonus and the charge SHALL be consumed once

#### Scenario: Wrong attack scope preserves charge

- **WHEN** the Actor makes a melee attack while carrying a ranged-only Falkenauge charge
- **THEN** that attack SHALL receive no Falkenauge bonus and SHALL leave the charge intact

#### Scenario: Defender-owned resolution spends an attacker-owned charge

- **GIVEN** different active players own the attacker and defender Actors
- **WHEN** the defender resolves a matching armed attack using a weapon, Akrobatik, or no defense
- **THEN** the attacker's authorized client SHALL consume the charge exactly once
- **AND** the defender client SHALL NOT directly update the attacker's Actor
