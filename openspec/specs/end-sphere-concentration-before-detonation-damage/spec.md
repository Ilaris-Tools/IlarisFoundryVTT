# end-sphere-concentration-before-detonation-damage Specification

## Purpose

Specify end sphere concentration before detonation damage behavior.

## Requirements

### Requirement: end sphere concentration before detonation damage

The system SHALL not request concentration for a sphere application already detonating when its own blast damages its caster; damage and other active applications remain subject to normal rules.

#### Scenario: Caster hit by own sphere

- **WHEN** the sphere detonates with its caster inside the blast
- **THEN** damage applies but no check is requested for that sphere

#### Scenario: Other active concentration

- **WHEN** the same damage affects another still-active concentration application
- **THEN** the normal concentration check is still offered for that application
