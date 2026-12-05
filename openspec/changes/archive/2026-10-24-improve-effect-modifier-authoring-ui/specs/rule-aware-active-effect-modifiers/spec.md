## ADDED Requirements

### Requirement: Active Effect modifier editor offers validated selectors

The [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html) SHALL offer searchable Fertigkeit and Talent choices from configured Item [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) results, and Situation choices from the registered situation definitions. It SHALL support multiple selected values per dimension and SHALL persist the existing selector arrays. The editor SHALL reject newly entered unknown choices but SHALL display and preserve legacy unknown saved values until explicitly removed.

#### Scenario: Select and save several values

- **WHEN** an author selects two known skills and a registered situation and saves an Active Effect
- **THEN** the effect SHALL store those canonical values in the existing `selector.fertigkeit` and `selector.situation` arrays
- **AND** the selected values SHALL be visible when reopened

#### Scenario: Unknown new input

- **WHEN** an author types a value absent from the available list and activates Add
- **THEN** the value SHALL not be added or persisted
- **AND** the editor SHALL show a comprehensible warning

#### Scenario: Legacy unknown saved selector

- **WHEN** an Active Effect already contains a selector value absent from the current configured catalogs
- **THEN** the editor SHALL show that value as unknown
- **AND** a save without removing it SHALL preserve it

### Requirement: Modifier source and roll targets are explained in the editor

The editor SHALL display source ID `ordinary` as `Profan` and retain that persisted ID and its additive semantics. It SHALL explain that a `probe` target applies to a general roll including a roll with a selected talent, while a `talent` target applies only to a roll with a selected talent. It SHALL keep the current Ilaris stacking behavior unchanged.

#### Scenario: Existing ordinary source

- **WHEN** an author opens and saves an Active Effect with `system.ilarisSource = "ordinary"`
- **THEN** the editor SHALL display `Profan`
- **AND** the stored source SHALL remain `ordinary`

#### Scenario: Author compares Probe and Talent targets

- **WHEN** the author reviews target choices and help text
- **THEN** the scope of each target SHALL be distinguishable without inspecting code
- **AND** selecting either target SHALL retain its existing `probe` or `talent` identifier
