## MODIFIED Requirements

### Requirement: Visual spell sphere blast preview

The system SHALL provide a preview toggle on spell sphere sheets that renders the exact affected grid cells and their damage bands on the active canvas for square and hexagonal scenes, using the same grid-aware inclusion and distance model as detonation. Cells outside positive-damage bands SHALL not be shown as affected. On gridless scenes, the preview SHALL show the continuous Euclidean blast area and damage falloff using the same model as gridless detonation. The preview SHALL NOT create or modify persistent Scene documents. The preview control SHALL appear before the existing detonation control and be disabled when a matching active canvas, linked Token, or required geometry is unavailable. This uses the documented [`BaseGrid`](https://foundryvtt.com/api/v14/classes/foundry.grid.BaseGrid.html), [`Canvas`](https://foundryvtt.com/api/v14/classes/foundry.canvas.Canvas.html), [`InterfaceCanvasGroup`](https://foundryvtt.com/api/v14/classes/foundry.canvas.groups.InterfaceCanvasGroup.html), [`TokenDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and existing [`RegionDocument`](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) APIs.

#### Scenario: Preview shows exact grid cells and bands

- **WHEN** a user enables the preview for a sphere with a linked token on a square or hexagonal scene
- **THEN** the preview SHALL show each cell in a positive-damage band with its damage dice band
- **AND** the preview SHALL omit cells outside the positive-damage bands
- **AND** the displayed bands SHALL match the bands used if the sphere detonates in that state

#### Scenario: Preview follows the linked token

- **WHEN** the linked sphere Token changes position while the preview is enabled
- **THEN** the preview field SHALL move to the updated token footprint and preserve the damage bands derived from the sphere profile

#### Scenario: Gridless preview retains continuous behavior

- **WHEN** a user enables the preview for a sphere on a gridless scene
- **THEN** the preview SHALL show the continuous Euclidean area and falloff used by gridless detonation

#### Scenario: Preview becomes unavailable

- **WHEN** the active canvas does not show the sphere's recorded Scene, the linked Token is missing, or required grid geometry is unavailable
- **THEN** the preview toggle SHALL be disabled and no preview graphics SHALL be displayed

#### Scenario: Preview graphics are cleaned up

- **WHEN** the sheet closes, the linked Token is deleted, or the canvas tears down while a preview is enabled
- **THEN** the transient graphics SHALL be removed and destroyed without creating or updating a persistent document

#### Scenario: Preview does not alter detonation lifecycle

- **WHEN** a sphere is previewed and later detonated
- **THEN** detonation SHALL resolve once and existing sphere and Region cleanup SHALL continue
