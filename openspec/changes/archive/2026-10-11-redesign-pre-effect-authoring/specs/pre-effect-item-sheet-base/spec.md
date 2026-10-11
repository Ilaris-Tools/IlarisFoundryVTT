## ADDED Requirements

### Requirement: Pre-Effect authoring has semantic cards and accessible controls

The [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) editor SHALL show each Pre-Effect in a card identified by title and readable summary chips. It SHALL group ordinary controls under `Auslöser und Dauer`, `Wirkungen` and `Ilaris-Modifikatoren` as applicable, put system paths, operations, priorities and IDs under collapsed `Erweitert`, and preserve every stored field and existing create/delete action.

#### Scenario: Author scans multiple effects

- **WHEN** an Item has several configured Pre-Effects
- **THEN** each card SHALL show its title and human-readable summary without raw enum keys, and ordinary controls SHALL precede technical controls

#### Scenario: Delete does not toggle disclosure

- **WHEN** the author activates a card's labeled delete button
- **THEN** the corresponding entry SHALL be removed without the click also toggling the card disclosure

#### Scenario: Technical values remain editable

- **WHEN** the author opens `Erweitert`, changes a technical field, saves and reopens the Item
- **THEN** the changed value SHALL persist while all untouched effect values remain

### Requirement: Pre-Effect fields use readable labels and bounded layout

The editor SHALL align each label with its control in bounded rows, label duration units `Initiativephasen`, show configured damage-type display names in summaries, and provide accessible names plus `data-tooltip` for icon-only actions. Its add, edit, reorder and delete controls SHALL use the existing AppV2 `data-action` contract with distinct entry targets. It SHALL use a consistent button hierarchy by form, size and placement and style the information icon with existing window colors. Instant-effect wording SHALL distinguish direct damage from absence of a persistent effect.

#### Scenario: Typed damage is summarized

- **WHEN** a change uses `TRUE_DAMAGE` whose configured label differs from that key
- **THEN** its visible summary SHALL show the configured label while its persisted key remains `TRUE_DAMAGE`

#### Scenario: Action controls are understandable

- **WHEN** a user inspects or focuses add, edit, reorder or delete controls
- **THEN** each icon action SHALL have a meaningful accessible name and tooltip, and values SHALL remain within the sheet's normal content width
