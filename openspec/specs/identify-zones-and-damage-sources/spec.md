# identify-zones-and-damage-sources Specification

## Purpose

Specify identify zones and damage sources behavior.

## Requirements

### Requirement: identify zones and damage sources

The system SHALL let users identify visible persistent Ilaris zones and understand their effects, and SHALL identify the source of zone-caused damage on the corresponding chat message.

#### Scenario: Multiple visible zones

- **WHEN** a user inspects overlapping or nearby permitted zones
- **THEN** the user can distinguish their names and meaningful effect summaries without leaving normal play or blocking token interaction

#### Scenario: Damage source

- **WHEN** fire or thorn wall damage is applied, including damage too low to cause wounds
- **THEN** the corresponding chat message names the actual wall and preserves the existing result

#### Scenario: Existing and hidden zones

- **WHEN** an older generic zone or a zone not visible to that user exists
- **THEN** the former is identified from existing provenance where possible and the latter is not exposed
