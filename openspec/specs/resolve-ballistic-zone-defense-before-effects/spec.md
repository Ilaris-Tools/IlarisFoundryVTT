# resolve-ballistic-zone-defense-before-effects Specification

## Purpose

Specify resolve ballistic zone defense before effects behavior.

## Requirements

### Requirement: resolve ballistic zone defense before effects

On the initial activation of a ballistic zone spell, the system SHALL resolve each affected target's defense before offering resistance or applying a hit-dependent effect.

#### Scenario: Successful defense

- **WHEN** a target inside Aeolitus successfully defends
- **THEN** the target receives neither the hit-dependent KK resistance prompt nor its effect

#### Scenario: No or failed defense

- **WHEN** an affected target declines or fails defense
- **THEN** the target receives the configured KK resistance exactly once

#### Scenario: Multiple targets

- **WHEN** several tokens are within the ballistic area without manual target selection
- **THEN** each affected target has its own defense and independently receives only the appropriate result
