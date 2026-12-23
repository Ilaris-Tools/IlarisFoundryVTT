## ADDED Requirements

### Requirement: Target picker supports window resizing

The target picker SHALL open at a substantial viewport-bounded height and SHALL allow the user to resize it using [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) window controls. The list SHALL adapt to the available height while actions remain accessible and selected targets remain selected.

#### Scenario: Resize a crowded target picker

- **WHEN** a user opens the picker and resizes it smaller and then larger
- **THEN** the target list SHALL adapt to the available height, the action controls SHALL remain accessible, and existing selections SHALL remain selected.
