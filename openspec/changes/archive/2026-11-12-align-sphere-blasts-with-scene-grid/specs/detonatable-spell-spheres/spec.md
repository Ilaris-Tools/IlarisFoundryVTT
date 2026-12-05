## ADDED Requirements

### Requirement: Grid-aware sphere blast targeting and falloff

A gridded spell sphere SHALL use native circular Region containment and planar Foundry grid-path distance between the nearest occupied origin and target spaces. Damage SHALL lose one die per complete configured step in scene units. Gridless targeting SHALL retain the existing Euclidean center distance and strict radius. Existing detonation and cleanup lifecycle SHALL be preserved. Foundry's containment test points govern membership; arbitrary occupied-cell overlap is not guaranteed.

#### Scenario: Four-dice sphere uses grid-step damage bands

- **WHEN** a 4W6 sphere has a step distance equal to one cell and detonates on a free square or hex grid
- **THEN** aligned one-cell targets at 0, 1, 2, and 3 measured steps receive 4W6, 3W6, 2W6, and 1W6
- **AND** targets at 4 or more measured steps receive no sphere damage

#### Scenario: Larger eligible Token

- **WHEN** Foundry determines a multi-cell Token is inside the Region
- **THEN** damage uses the nearest occupied origin and target spaces

#### Scenario: Gridless spheres retain continuous behavior

- **WHEN** a sphere detonates on a gridless scene
- **THEN** the existing Euclidean center distance and strict radius are used

#### Scenario: Native circle containment

- **WHEN** a sphere and ordinary circular Zone share the same origin and radius
- **THEN** both use native Region geometry and Token containment semantics
