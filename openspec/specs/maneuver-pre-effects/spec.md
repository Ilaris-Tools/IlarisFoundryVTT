## Purpose

Maneuver-specific Pre-Effect authoring and final-combat-outcome execution.

## Requirements

### Requirement: Maneuvers author the established pre-effect payload

A `manoever` Item SHALL support an optional `system.preEffects` array using the same effect payload as an übernatürlich Item. Each maneuver pre-effect SHALL declare `activation` as either `onConfirmedHit` or `onSuccessfulDefense`, and MAY declare native changes, Ilaris modifiers, duration, an `avoidTest`, and a supported structured ending. The maneuver Item sheet SHALL render and persist this configuration without changing the immediate `modifications` array.

The maneuver input model SHALL support `SELECTOR` with an ordered list of author-configured choices. Combat dialogs SHALL render the selector as a dropdown with an empty default. A non-empty selector choice SHALL activate the maneuver, make its raw selected value available to its pre-effects, and apply ordinary maneuver modifications once rather than numerically multiplying them by the chosen string.

Runtime-generated maneuver objects parsed from a spell or liturgy `system.modifikationen` property SHALL remain outside this capability. They SHALL retain their existing immediate-modification behavior and SHALL not gain pre-effects or selector input semantics.

#### Scenario: A maneuver pre-effect is persisted

- **WHEN** a GM configures an `onConfirmedHit` pre-effect on a maneuver
- **THEN** reopening the maneuver Item SHALL show the same activation and pre-effect data
- **AND** the maneuver's existing roll modifications SHALL remain unchanged

#### Scenario: A selector input activates a maneuver once

- **WHEN** a GM configures a maneuver selector with Hauptwaffe and Nebenwaffe and a player chooses Nebenwaffe in the combat dialog
- **THEN** the maneuver SHALL be selected once
- **AND** its pre-effect SHALL receive `Nebenwaffe` as the selected input value

#### Scenario: Generated spell modification maneuver remains unchanged

- **WHEN** a spell or liturgy produces a runtime maneuver from `system.modifikationen`
- **THEN** that generated maneuver SHALL retain its existing immediate modification behavior
- **AND** it SHALL not expose maneuver pre-effects or selector choices

### Requirement: Selected maneuver pre-effects use final combat outcomes

The system SHALL dispatch a selected maneuver pre-effect only after the relevant attack-versus-defense result is final. An `onConfirmedHit` pre-effect SHALL apply only when the attacker wins; an `onSuccessfulDefense` pre-effect SHALL apply only when the defender wins. The dispatcher SHALL use the combat dialog's selected targets without a separate target-mapping field.

#### Scenario: Attack maneuver uses selected defenders

- **WHEN** a selected offensive maneuver has an `onConfirmedHit` pre-effect and an attack against a selected defender is confirmed
- **THEN** the system SHALL apply the pre-effect to that defender

#### Scenario: Defense maneuver uses the attacker target

- **WHEN** a defender selects a maneuver with an `onSuccessfulDefense` pre-effect and wins the defense
- **THEN** the system SHALL apply the pre-effect to the defense dialog's automatically selected attacker

#### Scenario: Negated attack does not apply hit effects

- **WHEN** a selected offensive maneuver has an `onConfirmedHit` pre-effect and the defender wins the resolution
- **THEN** the system SHALL not create its ActiveEffect or resistance prompt

### Requirement: Maneuver effects reuse resistance and ActiveEffect materialization

Maneuver pre-effects SHALL use the same resistance selection and effect materialization behavior as supernatural pre-effects. A failed resistance SHALL create the configured embedded [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) on the target through the established Actor embedded-document flow. The created effect SHALL record `sourceType: "maneuver"`, the source maneuver UUID, the maneuver user's Actor UUID, and an application ID.

#### Scenario: Niederwerfen applies Liegend after failed resistance

- **WHEN** Niederwerfen is selected, the attack is confirmed, and the target fails its configured KK resistance
- **THEN** the target SHALL receive the configured Liegend ActiveEffect
- **AND** the effect SHALL retain maneuver provenance

#### Scenario: Successful resistance avoids Niederwerfen

- **WHEN** Niederwerfen is selected, the attack is confirmed, and the target succeeds its configured KK resistance
- **THEN** the system SHALL not create the Liegend ActiveEffect

### Requirement: Reviewed maneuvers use persistent effects where their rules require them

Binden, Niederwerfen, Umreißen, and Umklammern SHALL be authored as reviewed maneuver pre-effect data. Binden SHALL create its VT penalty on a successful defense for one owner turn through the end of the attacker's next initiative phase. Niederwerfen and Umreißen SHALL use their configured resistance gates and create Liegend on failure. Umklammern SHALL create its configured penalties and opposed-escape ending after a confirmed hit.

#### Scenario: Binden lasts through the attacker's next phase

- **WHEN** Binden is selected during a successful defense
- **THEN** the attacker SHALL receive the configured VT penalty ActiveEffect
- **AND** it SHALL remain active through that attacker's next initiative phase
- **AND** it SHALL expire at the end of that phase

#### Scenario: Umklammern creates a resistant persistent hold

- **WHEN** Umklammern is selected and the attack is confirmed
- **THEN** the defender SHALL receive its configured persistent hold effect
- **AND** the effect SHALL expose the configured opposed-escape ending

#### Scenario: Umreißen applies Liegend through the shared resistance flow

- **WHEN** Umreißen is selected, the attack is confirmed, and the target fails its configured resistance
- **THEN** the target SHALL receive its configured Liegend ActiveEffect

### Requirement: Entwaffnen uses a bounded equipped-weapon operation

The system SHALL support the `deselectEquippedWeapon` maneuver pre-effect operation after its configured resistance gate. Entwaffnen SHALL pass its selected `Hauptwaffe` or `Nebenwaffe` input to that operation. The operation SHALL clear only the target weapon's corresponding selected slot flag. It SHALL not delete, move, or otherwise alter the weapon in this iteration.

#### Scenario: Failed KK resistance deselects the chosen weapon

- **WHEN** Entwaffnen is selected with Hauptwaffe, the attack is confirmed, and the target fails its KK resistance
- **THEN** the system SHALL clear that weapon's Hauptwaffe selection
- **AND** it SHALL leave the weapon owned by the target

#### Scenario: No equipped target weapon performs no update

- **WHEN** Entwaffnen resolves with a selected slot after a failed KK resistance but the target has no weapon in that selected slot
- **THEN** the system SHALL notify the user
- **AND** it SHALL not update or delete any Item

### Requirement: On-hit maneuver effects use the confirmed combat outcome

After an attack and defense comparison, the system SHALL dispatch on-hit maneuver Pre-Effects according to the confirmed hit, independent of the generic attack roll's unbounded success flag. It SHALL retain the original roll total for resistance difficulty and SHALL not dispatch on-hit effects after successful defense. Target conditions use [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) embedded [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) documents.

#### Scenario: Niederwerfen after failed defense

- **WHEN** an attacker selects Niederwerfen, rolls a normal attack, and the target's defense fails
- **THEN** the target receives the configured resistance prompt and, on failed resistance, Liegend

#### Scenario: Defense succeeds

- **WHEN** the target successfully defends the same attack
- **THEN** no Niederwerfen resistance or Liegend effect occurs

### Requirement: Binden separates current defense cost from opponent penalty

On a successful Binden defense, the defender's current check SHALL retain its configured `VT -X` maneuver modifier, while the persistent [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL be created exactly once on the attacking [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). The defender SHALL remain the effect source. The penalty SHALL remain through the attacker's next [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) initiative phase as already specified.

#### Scenario: Defender wins with Binden

- **WHEN** the defender chooses Binden with X=4 and wins the defense
- **THEN** the current defense roll SHALL include the maneuver's -4 cost
- **AND** the attacker SHALL receive one continuing -4 VT effect
- **AND** the defender SHALL receive no continuing Binden effect from that exchange.

#### Scenario: Defender does not win

- **WHEN** the Binden defense fails against the attack
- **THEN** no continuing Binden effect SHALL be created on either Actor.

#### Scenario: The defender does not own the attacker

- **WHEN** the defending player wins with Binden against an Actor they cannot update
- **THEN** the active GM SHALL apply the same single continuing effect to the attacker using the recorded attack and defense Rolls
- **AND** a request without matching owner-authored roll messages, a permitted maneuver, and the recorded attack target SHALL create no effect.

#### Scenario: A defense request is replayed

- **WHEN** two requests cite the same attack and defender, including two different defense messages sent concurrently
- **THEN** at most one set of continuing maneuver effects SHALL be created for that attack and defender.

### Requirement: Generated maneuver effects respect activation and target direction

A proposed maneuver Pre-Effect on an [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL specify a supported activation and an effect target supported by the existing maneuver runtime. The generator SHALL not treat a successful defense as a confirmed hit or assign an opponent penalty to the defender.

#### Scenario: Confirmed-hit maneuver

- **WHEN** the rule explicitly applies an effect after a confirmed hit
- **THEN** an accepted proposal uses `onConfirmedHit` and the existing hit-resolution path applies it to the specified target.

#### Scenario: Successful-defense maneuver

- **WHEN** the rule explicitly penalizes the attacker after a successful Binden-style defense
- **THEN** an accepted proposal uses `onSuccessfulDefense`, and the existing defense-resolution path applies the penalty to the attacker only after a winning defense.

#### Scenario: Trigger or target unknown

- **WHEN** the rule text does not identify a supported trigger or target direction
- **THEN** no automatic Pre-Effect is proposed and the missing decision is shown as manual.
