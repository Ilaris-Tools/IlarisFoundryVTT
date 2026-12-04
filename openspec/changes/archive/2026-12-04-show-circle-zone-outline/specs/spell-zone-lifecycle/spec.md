## ADDED Requirements

### Requirement: Circle Zones show their outline alongside grid coverage

Visible Ilaris circle Zones SHALL show a distinct circular outline from the circle center and radius during placement, committed display, selection and dragging. The outline SHALL track the current [RegionLayer](https://foundryvtt.com/api/v14/classes/foundry.canvas.layers.RegionLayer.html) preview or committed [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) geometry. The [Region](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Region.html) SHALL retain native coverage and editing behavior. Partially covered cells SHALL remain highlighted when native coverage includes them. The outline SHALL have no effect on token containment, movement segmentation or Zone effects.

#### Scenario: Pandämonium on a square grid

- **WHEN** a GM previews and confirms a base-radius Pandämonium Zone on a square grid
- **THEN** a two-step circular outline is visible alongside native cell highlighting
- **AND** the same cells are highlighted as with native coverage alone, including any partially covered cells that Foundry counts

#### Scenario: Selecting and moving a placed circle

- **WHEN** a GM selects and drags a placed circle Zone
- **THEN** the outline remains apparent even when rectangular editor bounds are visible
- **AND** the outline and native coverage follow the same preview position
- **AND** after confirmation and reload, both reflect the saved position
- **AND** canceling a drag restores both to the original position

#### Scenario: Circle Zones on hex and gridless scenes

- **WHEN** a circle Zone is displayed on a hex grid or in a gridless scene
- **THEN** the circle outline is visible
- **AND** hex scenes retain native cell highlighting while gridless scenes show continuous geometry

#### Scenario: Outline visibility and cleanup

- **WHEN** a circle preview is canceled or a circle Region is hidden from the viewer, removed, or left behind on a different scene
- **THEN** its outline is not shown to that viewer
