## ADDED Requirements

### Requirement: Ilaris Zones use native Region geometry

Circle, cone, and rectangle Zones SHALL retain Foundry's native Region geometry for placement, target containment, persistent membership and movement segmentation. Foundry's Token containment test points and movement behavior SHALL remain authoritative, including for unsnapped and unusually shaped Tokens. Grid-based Region shapes are continuous grid-metric polygons and SHALL NOT be described as unions of entire grid cells. On square and hex grids, placement and committed Region rendering SHALL indicate the cells that Foundry coverage associates with aligned one-cell Tokens for circle, cone, and rectangle Zones. These indications SHALL agree with native containment for aligned one-cell Tokens on free grids; they SHALL NOT imply arbitrary occupied-cell overlap or replace native movement segmentation. Materialized dimensions and placement range SHALL remain scene distances. Gridless Zones SHALL retain continuous geometry. Existing filters, effects, resistance, timing, ownership and cleanup SHALL remain unchanged.

#### Scenario: Preview and confirmed Region

- **WHEN** an instant or persistent Zone is placed
- **THEN** the confirmed Region uses the placement preview geometry
- **AND** target and membership decisions use Foundry Token containment

#### Scenario: Cell indications for ordinary Zones

- **WHEN** a circle, cone, or rectangle Zone is placed or displayed as a committed Region on a square or hex grid
- **THEN** its native coverage indication shows cells for aligned one-cell Tokens
- **AND** an aligned one-cell Token on a free grid uses the same inclusion decision
- **AND** moving or rotating the placement updates the indication

#### Scenario: Existing Ilaris Zone Region

- **WHEN** the authoritative GM views a Scene containing an Ilaris Zone with an older highlight mode
- **THEN** only its highlight mode is updated to native coverage
- **AND** Region identity, geometry, ownership and flags are preserved and unrelated Regions remain unchanged

#### Scenario: Wall movement

- **WHEN** a Token moves across a wall Zone
- **THEN** Foundry Region movement segmentation determines its boundary events
- **AND** teleport and MOVE-only paths retain their established behavior

## MODIFIED Requirements

### Requirement: Successful instant-zone resolution

An instant Zone SHALL resolve only after a successful spell roll. Current Tokens contained by the confirmed Region under Foundry's native Token containment semantics SHALL be converted into token-aware selectedActors and passed to the existing pre-effect pipeline.

#### Scenario: Tlalucs cone affects current occupants

- **WHEN** Tlalucs Odem Pestgestank succeeds with a confirmed cone
- **THEN** every Token contained by the confirmed Region receives existing pre-effect processing once

#### Scenario: Failed instant zone has no effects

- **WHEN** an instant Zone spell fails
- **THEN** no target receives damage, resistance prompt, or persistent Zone Region
