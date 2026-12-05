## ADDED Requirements

### Requirement: Pre-Effect outcomes share one authoring group

The [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) editor SHALL place damage, independent side effects, and Ilaris modifiers within one “Wirkungen” group and SHALL offer separate add choices for all three. Existing persisted paths on the [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL remain stable.

#### Scenario: Author adds one of three outcomes

- **WHEN** the author opens a Pre-Effect with no configured outcome and chooses “Nebeneffekt,” “Schaden,” or “Ilaris-Modifikator”
- **THEN** only the corresponding editor SHALL expand within “Wirkungen”
- **AND** the saved outcome SHALL reopen with the same data.

### Requirement: Empty resistance cards omit irrelevant outcome controls

The editor SHALL show configured outcomes and an explicit add action but SHALL NOT present an unused side-effect checklist in a resistance-only card.

#### Scenario: Resistance without side effect

- **WHEN** a Pre-Effect has a resistance test but no damage or independent side effect
- **THEN** the side-effect checklist SHALL remain collapsed until the author chooses to add one.
