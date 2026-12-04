## Purpose

Structured Actor predicates for persistent zone effects and movement prompts.

## Requirements

### Requirement: Zones filter targets from structured Actor data

Zones SHALL apply effects and movement prompts only to contained targets matching configured type/item predicates.

#### Scenario: Pandämonium excludes Unheilig

- **WHEN** an occupant has the _Unheilig_ embedded Item
- **THEN** Pandämonium SHALL not apply its DOT or movement resistance

#### Scenario: Schutzkreis filters a configured creature type

- **WHEN** a contained creature's `system.kreaturentyp` matches its configured string
- **THEN** the zone SHALL apply its configured protection interaction

#### Scenario: Held Actors compare as humanoid

- **WHEN** a zone filters for the configured string `humanoid`
- **THEN** a contained `held` Actor SHALL match even without `system.kreaturentyp`
