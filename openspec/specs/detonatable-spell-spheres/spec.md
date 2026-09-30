## Purpose

Caster-owned spell spheres that detonate into distance-scaled circular damage.

## Requirements

### Requirement: A caster-owned spell sphere can detonate once

The sphere owner SHALL expose a controlled detonation that applies authored radial damage and then removes the sphere.

#### Scenario: Ignisphaero detonates with distance scaling

- **WHEN** its caster selects Detonieren
- **THEN** the configured circular area SHALL receive distance-reduced fire damage and Nachbrennen
