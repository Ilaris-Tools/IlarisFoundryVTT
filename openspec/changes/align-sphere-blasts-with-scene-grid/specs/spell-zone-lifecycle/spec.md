## ADDED Requirements

### Requirement: Every Ilaris Zone uses one scene-grid geometry

Every Ilaris Zone with a circle, cone, or rectangle profile SHALL use one affected-area and Token-occupancy contract for its placement preview, confirmed [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), current target selection, persistent membership, and entry or traversal boundaries. This SHALL apply to instant and persistent Zones, triggered and passive applications, walls, and detonatable spell spheres. On square and hex scenes, the displayed affected cells SHALL match the cells used by Zone resolution. A Token occupying an affected cell SHALL be treated consistently by the applicable [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) Region containment and movement APIs. Zone-specific target filters, effects, resistance, timing, ownership, and cleanup SHALL remain independent of geometry. The system SHALL verify and reuse Foundry's grid-based Region behavior where it satisfies this contract; it SHALL NOT keep a separate preview or damage boundary that disagrees with the Region.

#### Scenario: Instant cone uses its displayed cells

- **WHEN** a caster places an instant cone Zone on a square or hex scene and succeeds at the cast
- **THEN** the affected cells shown by the placement preview SHALL match the committed Region
- **AND** a Token inside those cells SHALL be eligible for the Zone's configured effect while a Token outside them SHALL not

#### Scenario: Circle and rectangle use the same placement and membership boundary

- **WHEN** a circle or rectangular Zone becomes persistent after its placement preview
- **THEN** its created Region and its initial, entry, re-entry, and passive membership decisions SHALL use the displayed affected area
- **AND** changing the scene from square to either hex orientation SHALL not introduce a second Euclidean target boundary

#### Scenario: Wall movement uses the displayed boundary

- **WHEN** a Token moves across an affected cell of a rectangular wall Zone
- **THEN** its eligible ENTER or EXIT movement segment SHALL be classified against the same Region boundary shown by the Zone
- **AND** teleport and MOVE-only paths SHALL retain their established non-traversal behavior

#### Scenario: Token footprint intersects an affected cell

- **WHEN** a Token occupies multiple grid cells and at least one of those cells is in a Zone's displayed affected area
- **THEN** its containment decision SHALL use that occupied-cell overlap consistently for instant targeting and persistent membership
- **AND** its movement-boundary decision SHALL use the corresponding footprint boundary

#### Scenario: Authored and scaled dimensions retain scene units

- **WHEN** a Zone's radius, length, width, or placement range is materialized from its profile, including purchased-QS scaling
- **THEN** its preview and effective Region SHALL use that same dimension in scene distance units on square and hex grids
- **AND** a change in distance represented by one cell SHALL not silently change the authored distance

#### Scenario: Gridless Zones retain continuous geometry

- **WHEN** any supported Zone is placed on a gridless scene
- **THEN** its preview, Region containment, and applicable movement boundary SHALL retain continuous Foundry geometry

#### Scenario: Geometry does not invent consequences

- **WHEN** a Zone has no distance-dependent damage or other banded consequence
- **THEN** its preview SHALL show only its affected area
- **AND** the Zone SHALL retain its existing target filter, effect, resistance, and trigger timing

## MODIFIED Requirements

### Requirement: Successful instant-zone resolution

An instant Zone SHALL resolve only after a successful spell roll. Current Tokens contained by the confirmed Region under the common scene-grid geometry and Token-occupancy contract SHALL be converted into token-aware selectedActors and passed to the existing pre-effect pipeline using [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) membership or [TokenDocument.testInsideRegion](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). The displayed placement area and this containment decision SHALL agree.

#### Scenario: Tlalucs cone affects current occupants

- **WHEN** Tlalucs Odem Pestgestank succeeds with a confirmed cone
- **THEN** every Token contained by the confirmed Region under the common Zone geometry contract SHALL receive the existing pre-effect processing once
- **AND** a Token outside the displayed affected cells SHALL not receive it

#### Scenario: Failed instant zone has no effects

- **WHEN** an instant Zone spell fails
- **THEN** no target SHALL receive damage, a resistance prompt, or a persistent Zone Region
