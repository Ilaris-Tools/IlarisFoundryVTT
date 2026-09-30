## Purpose

Cleanup of all artifacts belonging to an interrupted concentrated cast.

## Requirements

### Requirement: Concentrated applications end atomically on agreed interruption

`requiresConcentration` applications SHALL end when their caster starts another spell, makes another skill roll, or fails the documented damage disturbance check.

#### Scenario: One interrupted cast cleans only its own artifacts

- **WHEN** a caster interrupts one concentration application
- **THEN** its effects, summons, Items, Tokens, and Regions SHALL be removed without affecting another cast
