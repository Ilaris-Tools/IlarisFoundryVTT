## ADDED Requirements

### Requirement: Pre-Effect disclosures are discoverable

The shared [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) Pre-Effect editor SHALL render every expandable card with a visible expand/collapse affordance, keyboard focus indication, and an accessible summary label. The title and summary chips SHALL remain legible in both states.

#### Scenario: A user finds the hidden armed controls

- **WHEN** a Pre-Effect card containing an armed combat effect is collapsed
- **THEN** the user SHALL see a labeled disclosure control and SHALL be able to expand it by pointer or keyboard to reach its fields
