## ADDED Requirements

### Requirement: Zone profile editor reveals applicable settings

The [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) zone editor SHALL use one label/control pair per row and SHALL show shape, duration and movement-resistance fields only while their selected mode makes them applicable. Hidden controls SHALL not destroy previously stored zone values. The absent-zone state SHALL continue to use the existing add-automation affordance.

#### Scenario: Shape changes

- **WHEN** an author selects a cone
- **THEN** cone angle SHALL be available and wall width SHALL be absent
- **AND** choosing wall or rectangle SHALL make wall width available instead of cone angle

#### Scenario: Lifecycle and duration source change

- **WHEN** an author selects an instant lifecycle
- **THEN** the duration block SHALL be absent
- **AND** a limited lifecycle SHALL show scene rounds only for fixed duration and caster attribute only for attribute duration

#### Scenario: Movement resistance is enabled

- **WHEN** movement resistance is enabled
- **THEN** its controls SHALL appear with the existing default difficulty `12` when no value is stored
- **AND** disabling it SHALL hide those controls without clearing a previously saved value

#### Scenario: Labels and help are clear

- **WHEN** an author opens the editor
- **THEN** `Länge` and `auslösen` SHALL be spelled correctly, and explanatory guidance SHALL be visible as text rather than raw HTML in a tooltip
