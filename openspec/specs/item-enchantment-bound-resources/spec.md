# item-enchantment-bound-resources Specification

## Purpose

Specify item enchantment bound resources behavior.

## Requirements

### Requirement: Explicit bound energy for persistent Item enchantments

The system SHALL allow supported persistent Item-target Pre-Effects to configure and display an explicit bound gAsP or gKaP amount. A successful applied enchantment SHALL reserve that amount once on the caster, independently of the number of ActiveEffects or the targeted Item's owner. Ordinary current-energy costs SHALL be handled separately without spending the bound amount twice.

#### Scenario: Bannschwert binding

- **WHEN** a held caster successfully applies Bannschwert using the normal 16 AsP cost and sufficient bound capacity
- **THEN** current AsP SHALL decrease by 16 and the caster's bound gAsP SHALL increase by 4 once for that application
- **AND** the applied weapon effect group SHALL identify the binding

#### Scenario: Waffenweihe binding

- **WHEN** a held caster successfully applies Waffenweihe using the normal 8 KaP cost and sufficient bound capacity
- **THEN** current KaP SHALL decrease by 8 and the caster's bound gKaP SHALL increase by 2 once for that application

#### Scenario: Failed cast or application

- **WHEN** a cast fails or an Item enchantment cannot be applied
- **THEN** it SHALL leave no orphan bound reservation
- **AND** ordinary cast-cost handling SHALL remain governed by the existing rules

### Requirement: Release follows the enchantment application

The system SHALL retain sufficient provenance to release an application's reservation exactly once when that application ends, including supported replacement and deletion paths. Removing one component SHALL NOT release a still-active multi-effect application. Releasing the reservation SHALL NOT refund spent current energy.

#### Scenario: Release a multi-effect enchantment

- **WHEN** the user releases a Bannschwert application represented by multiple ActiveEffects
- **THEN** its caster SHALL recover exactly four points of bound capacity once
- **AND** other enchantments and their reservations SHALL remain unchanged

#### Scenario: Missing caster or unsupported Actor

- **WHEN** the caster cannot be resolved or an Actor cannot support the bound-resource field
- **THEN** the system SHALL communicate the problem and SHALL NOT silently discard recoverable reservation provenance or pretend binding succeeded

#### Scenario: Existing untracked enchantment

- **WHEN** an existing enchantment has no trustworthy bound-resource provenance
- **THEN** the system SHALL NOT automatically debit or release guessed bound points
- **AND** guidance SHALL identify the necessary manual handling

### Requirement: Bound energy remains the caster's own resource

The system SHALL NOT count Blutmagie or Verbotene Pforten as sources for the bound gAsP amount. Unsupported combinations SHALL be clearly identified for manual handling rather than silently misaccounted.

#### Scenario: Replacement energy is selected

- **WHEN** a supported enchantment uses an ordinary-cost replacement that cannot provide gAsP
- **THEN** the bound amount SHALL still be sourced from the caster or the unsupported case SHALL be explicitly reported for manual handling
