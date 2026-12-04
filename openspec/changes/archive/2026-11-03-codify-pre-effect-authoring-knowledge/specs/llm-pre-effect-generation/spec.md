## ADDED Requirements

### Requirement: Generator selects shared authoring guidance by context

The generator SHALL select a bounded subset of applicable patterns from the shared authoring source when building prompts for a spell, liturgy, or supported maneuver [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). It SHALL still validate the model response against the current Item-type contract and require GM acceptance in the [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html).

#### Scenario: Spell-specific prompt

- **WHEN** the source Item is a spell with fire damage and a separate resistance
- **THEN** the prompt includes relevant damage and resistance patterns but excludes maneuver-only activation examples.

#### Scenario: Guidance conflicts with validation

- **WHEN** a model response follows an outdated example but violates the current validator
- **THEN** the response is rejected and the Item remains unchanged.
