## ADDED Requirements

### Requirement: Grid-aware sphere blast targeting and falloff

This requirement specializes the common Zone geometry contract: a sphere and an ordinary circular Zone with the same origin and radius SHALL identify the same affected cells and Token-occupancy boundary on a gridded scene. Only the sphere adds distance-dependent damage bands.

On square and hexagonal scenes, spell sphere detonation SHALL determine affected targets and damage falloff from one scene-grid-aware distance model shared with the blast preview. A target token SHALL be affected when its nearest occupied cell is within a positive-damage band from the sphere's occupied origin cells. Damage dice SHALL decrease by one for each configured step distance, with zero dice outside all positive-damage bands. The configured step distance and measured grid-path distance SHALL be expressed in compatible scene distance units, accounting for the scene's configured distance per grid cell. For a 4W6 sphere where the configured step distance equals one scene grid cell, distances of 0, 1, 2, and 3 grid steps SHALL yield 4W6, 3W6, 2W6, and 1W6 respectively; distance 4 or greater SHALL yield no damage. Gridless scenes SHALL retain the existing continuous Euclidean target selection and falloff. The implementation SHALL use Foundry v14 grid measurement APIs, including [`BaseGrid.measurePath`](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), and SHALL preserve the existing [`TokenDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) and [`RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) lifecycle.

#### Scenario: Four-dice sphere uses grid-step damage bands

- **WHEN** a 4W6 sphere whose configured step distance equals one scene grid cell detonates on a square or hexagonal grid
- **THEN** targets at 0, 1, 2, and 3 measured grid steps from the sphere SHALL receive 4W6, 3W6, 2W6, and 1W6 respectively
- **AND** targets at 4 or more measured grid steps SHALL receive no sphere damage

#### Scenario: Token footprint intersects an affected cell

- **WHEN** a target token occupies multiple grid cells and at least one occupied cell lies within a positive-damage band
- **THEN** the target SHALL be included using the nearest occupied-cell distance from the sphere origin footprint
- **AND** the damage band SHALL match the preview band for that target

#### Scenario: Gridless spheres retain continuous behavior

- **WHEN** a spell sphere detonates on a gridless scene
- **THEN** target inclusion and falloff SHALL retain the existing Euclidean center-distance behavior and strict radius boundary

#### Scenario: Grid shape and damage resolution agree

- **WHEN** a sphere detonates on a gridded scene
- **THEN** the transient [`RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) inclusion geometry, target selection, and damage bands SHALL represent the same positive-damage grid field
- **AND** existing sphere detonation and cleanup lifecycle SHALL continue to run once

#### Scenario: Sphere and ordinary circle share the affected area rule

- **WHEN** a sphere blast and an ordinary circular Zone use the same origin and radius on a square or hex scene
- **THEN** their Regions SHALL identify the same affected cells and Token-occupancy boundary
- **AND** only the sphere SHALL assign distance-dependent damage bands to those cells
