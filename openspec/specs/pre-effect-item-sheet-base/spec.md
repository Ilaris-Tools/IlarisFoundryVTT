## Purpose

Reusable Item sheet lifecycle for authoring the standard Pre-Effect structure.

## Requirements

### Requirement: Reusable Pre-Effect Item sheet base

The system SHALL provide a `PreEffectItemSheet` that extends the existing [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html)-based `IlarisItemSheet`. It SHALL own the standard `preEffects` Handlebars part, editor context, default factories, and mutation lifecycle for Item documents whose `system.preEffects` follows the standard Ilaris structure. A compatible concrete Item sheet SHALL be able to inherit that lifecycle while supplying only its own form part and source-specific context.

#### Scenario: A compatible child retains its own form

- **WHEN** a concrete Item sheet extends `PreEffectItemSheet`
- **THEN** it SHALL be able to define its own `form` Handlebars part
- **AND** it SHALL render the shared `preEffects` part without duplicating its editor handlers or default factories

#### Scenario: Shared editor normalizes indexed form data

- **WHEN** Foundry provides object-indexed `system.preEffects`, `changes`, or `ilarisModifiers` form data to the shared editor
- **THEN** add and remove operations SHALL normalize the structure before persisting it
- **AND** the operation SHALL preserve the remaining entries

### Requirement: Concrete sheets use sibling inheritance

`UebernatuerlichTalentSheet` and `ManoeverSheet` SHALL both extend `PreEffectItemSheet` directly. `ManoeverSheet` SHALL NOT inherit the supernatural item form, owned-supernatural-skill context, or LLM generation handler merely to author Pre-Effects.

#### Scenario: Maneuver sheet retains maneuver authoring

- **WHEN** a GM opens a maneuver item sheet
- **THEN** it SHALL render its maneuver form and the shared Pre-Effect editor
- **AND** its Pre-Effects SHALL expose maneuver activation and operation fields

#### Scenario: Supernatural sheet retains spell authoring

- **WHEN** a GM opens a Zauber or Liturgie item sheet
- **THEN** it SHALL render its supernatural form and the shared Pre-Effect editor
- **AND** an owned item SHALL retain its supernatural-fertigkeit selection

### Requirement: Shared pre-effect authoring configures creature Actor summons

The shared pre-effect editor SHALL let a GM enable an Actor summon, select a
source UUID from available compendium Actors whose type is `kreatur`, select
the German placement and lifetime labels, set an activation delay, and edit
source-data overrides with Mächtige-Magie amplification. The editor SHALL
persist the UUID and structured values in `system.preEffects` and SHALL not
show non-creature Actor sources as valid choices.

#### Scenario: GM configures a creature source and lifecycle

- **WHEN** a GM enables `Kreatur beschwören` on a pre-effect
- **THEN** the editor SHALL offer creature Actor sources from available Actor compendia
- **AND** it SHALL persist the selected source UUID, placement, lifetime, delay, and overrides after save and reopen

#### Scenario: No Actor source selection leaks into summon-item authoring

- **WHEN** a GM configures only `Gegenstand beschwören`
- **THEN** the existing Item source-kind and Item source controls SHALL retain their current behavior
- **AND** no Actor summon operation SHALL be persisted unless its own control is enabled

### Requirement: Shared form-submit normalizes nested array fields

The shared Pre-Effect form-submit handler SHALL normalize object-indexed form data for `system.spellModifications` — including each modification's nested `preEffects`, `changes`, `ilarisModifiers`, `summonItem.overrides`, `summonCreature.overrides`, `summonCreature.dominationChecks.entries`, and `resistanceOutcomes` outcome payloads — back to arrays before persisting via [Item.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), not only `system.preEffects`.

#### Scenario: Spell modification form controls survive auto-submit

- **WHEN** a GM toggles a checkbox inside a structured spell modification's Pre-Effect (for example `avoidTest.enabled`)
- **THEN** the submitted update SHALL persist that modification's Pre-Effects as an array
- **AND** the Item SHALL retain the same number of Pre-Effects in that modification

#### Scenario: Outcome-payload controls render correct indexed names

- **WHEN** the shared Pre-Effect editor renders a `resistanceOutcomes` outcome payload
- **THEN** each control name SHALL include the enclosing pre-effect index
- **AND** no control name SHALL contain an empty index segment (for example `system.preEffects..resistanceOutcomes.failure.enabled`)

### Requirement: Nested Pre-Effect controls persist complete values

The Pre-Effect item sheet SHALL persist a selected summon-item source kind and
render each newly added Ilaris modifier with its complete configured controls.

#### Scenario: Source kind persists and updates its catalog

- **WHEN** a GM selects `gegenstand` for a summon-item Pre-Effect source
- **THEN** the item SHALL persist `summonItem.sourceKind: "gegenstand"`
- **AND** reopening the sheet SHALL show the Gegenstand source catalog

#### Scenario: New Ilaris modifier exposes its target selector

- **WHEN** a GM adds an Ilaris modifier to a Pre-Effect
- **THEN** its target selector and other standard modifier controls SHALL be rendered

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

### Requirement: Pre-Effect disclosures are discoverable

The shared [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) Pre-Effect editor SHALL render every expandable card with a visible expand/collapse affordance, keyboard focus indication, and an accessible summary label. The title and summary chips SHALL remain legible in both states.

#### Scenario: A user finds the hidden armed controls

- **WHEN** a Pre-Effect card containing an armed combat effect is collapsed
- **THEN** the user SHALL see a labeled disclosure control and SHALL be able to expand it by pointer or keyboard to reach its fields

### Requirement: Pre-Effect disclosure follows its title

The Pre-Effect accordion summary SHALL present the effect name before its open/close disclosure control. The control SHALL remain keyboard accessible, retain its accessible labeling, and allow the title, control, and summary chips to wrap without clipping.

#### Scenario: Disclosure is positioned after the Pre-Effect name

- **WHEN** a Pre-Effect card is rendered in an Item sheet
- **THEN** its title SHALL appear before the `Öffnen` or `Schließen` disclosure control
- **AND** the control SHALL remain operable by keyboard and its state SHALL remain understandable to assistive technology
