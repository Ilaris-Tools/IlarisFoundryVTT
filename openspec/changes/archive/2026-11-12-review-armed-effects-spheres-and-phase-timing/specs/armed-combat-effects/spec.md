## ADDED Requirements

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
