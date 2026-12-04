## ADDED Requirements

### Requirement: Visual spell sphere blast preview

The system SHALL provide a preview toggle on spell sphere sheets that renders a noninteractive, transient circle on the active canvas around the linked sphere Token. The circle radius SHALL equal the stored dice count multiplied by the stored step distance and converted to pixels with the Scene grid size divided by the Scene grid distance. The preview SHALL NOT create or modify persistent Scene documents or alter detonation target selection or damage boundaries. The preview control SHALL appear before the existing detonation control and be disabled when a matching active canvas, linked Token, or valid grid scale is unavailable. This uses the documented [Canvas](https://foundryvtt.com/api/v14/classes/foundry.canvas.Canvas.html), [InterfaceCanvasGroup](https://foundryvtt.com/api/v14/classes/foundry.canvas.groups.InterfaceCanvasGroup.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) APIs.

#### Scenario: Toggle blast preview on and off

- **WHEN** a user enables the preview for a sphere with a linked token and valid active scene grid
- **THEN** the system displays a circle centered on that token with the scaled blast radius and reports the toggle as pressed
- **AND WHEN** the user disables the preview
- **THEN** the circle is removed and the toggle reports itself as not pressed

#### Scenario: Preview follows the linked token

- **WHEN** the linked sphere Token changes position while the preview is enabled
- **THEN** the preview circle moves to the token's updated center and retains the radius derived from the sphere profile

#### Scenario: Preview becomes unavailable

- **WHEN** the active canvas does not show the sphere's recorded Scene, the linked Token is missing, or the scene grid scale is invalid
- **THEN** the preview toggle is disabled and no preview graphics are displayed

#### Scenario: Preview graphics are cleaned up

- **WHEN** the sheet closes, the linked Token is deleted, or the canvas tears down while a preview is enabled
- **THEN** the transient graphics are removed and destroyed without creating or updating a persistent document

#### Scenario: Preview does not alter detonation behavior

- **WHEN** a sphere is previewed and later detonated
- **THEN** target selection and strict damage-radius boundary behavior remain unchanged
