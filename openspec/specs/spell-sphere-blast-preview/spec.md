## Purpose

Preview spell sphere blast areas and damage bands before detonation.

## Requirements

### Requirement: Visual spell sphere blast preview

The sphere sheet SHALL provide a noninteractive transient preview before the detonation control. Its radius SHALL equal the stored dice count multiplied by the stored step distance, converted to pixels using the Scene grid size divided by the Scene grid distance. On a grid the preview SHALL label each positive-damage cell covered by the native circle under Foundry’s aligned one-cell containment test. For aligned one-cell Tokens on a free grid, the displayed bands SHALL agree with target inclusion and damage. Native Region containment remains authoritative for unsnapped and unusually shaped Tokens; the preview does not promise that the whole cell lies in the Region. Gridless scenes SHALL retain a continuous Euclidean preview. Preview graphics SHALL be unavailable without matching active canvas, Token, or required geometry, follow movement and be cleaned up on close, Token deletion, or canvas teardown without modifying persistent documents.

#### Scenario: Hex outer damage bands

- **WHEN** a four-die sphere with step distance equal to one hex cell is previewed on a free hex scene
- **THEN** aligned cell centers at two and three grid steps show 2W6 and 1W6
- **AND** detonation applies the same bands to aligned one-cell targets

#### Scenario: Preview follows the linked token

- **WHEN** the sphere Token changes position
- **THEN** the transient preview updates from its new position

#### Scenario: Preview cleanup

- **WHEN** the sheet closes, the Token is deleted, or the canvas tears down
- **THEN** its graphics are destroyed without changing persistent documents

#### Scenario: Preview becomes unavailable

- **WHEN** the active canvas does not show the recorded Scene, the linked Token is missing, or geometry is unavailable
- **THEN** the preview control is disabled and no preview graphics remain

#### Scenario: Gridless preview

- **WHEN** the preview is enabled on a gridless scene
- **THEN** it shows the continuous Euclidean blast area

#### Scenario: Detonation after preview

- **WHEN** a sphere is previewed and later detonated
- **THEN** detonation resolves once and existing sphere cleanup continues

#### Scenario: Toggle blast preview on and off

- **WHEN** a user enables the preview for a sphere with a linked Token and valid active scene geometry
- **THEN** the system displays the applicable blast preview and reports the toggle as pressed
- **AND WHEN** the user disables the preview
- **THEN** the graphics are removed and the toggle reports itself as not pressed

#### Scenario: Preview does not alter detonation behavior

- **WHEN** a sphere is previewed and later detonated
- **THEN** previewing SHALL NOT change target selection or damage boundaries
