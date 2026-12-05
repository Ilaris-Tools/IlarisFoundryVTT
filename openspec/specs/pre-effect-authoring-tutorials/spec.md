## Purpose

Provide illustrated German tutorials for authoring and testing Pre-Effects in Foundry.

## Requirements

### Requirement: Illustrated Pre-Effect authoring walkthroughs

The project SHALL provide discoverable German tutorials that guide an author from an editable spell Item through configuration, persistence verification and a visible cast for instant damage, a timed Actor buff, a resistance check with separate success and failure outcomes, and a persistent Zone. The tutorials SHALL identify target, trigger, duration and relevant effect values, clearly label any simplified example, describe expected results and indicate any remaining manual rule. The examples SHALL be verified against the actual current [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet and [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) behavior after the review list is completed.

#### Scenario: New author follows the instant damage example

- **WHEN** an author follows the damage tutorial from an editable copy
- **THEN** they SHALL be able to identify and configure the visible target, instant effect, value and damage type controls
- **AND** verify the stored configuration after reopening and observe the stated outcome after a real cast

#### Scenario: Author builds a timed buff

- **WHEN** an author follows the buff tutorial
- **THEN** they SHALL be shown the relevant modifier and duration controls, the resulting Actor effect and how its expiry is tracked
- **AND** the tutorial SHALL state how to manage duration when no Encounter advances it

#### Scenario: Author configures a resistance outcome

- **WHEN** an author follows the resistance tutorial
- **THEN** the tutorial SHALL show the selected resistance and separately explain and verify the success and failure results
- **AND** it SHALL not attach independent damage to an unrelated resistance test

#### Scenario: Author configures a persistent Zone

- **WHEN** an author follows the Pandämonium walkthrough using an editable [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) copy
- **THEN** the illustrated steps SHALL identify shape, radius, placement range, duration, entry and creation triggers, and movement resistance
- **AND** the placed [Region](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Region.html) SHALL be shown with its circle outline, affected cells, and movement prompt
- **AND** the walkthrough SHALL distinguish the independent periodic damage from the movement check and manual Token repositioning

### Requirement: Screenshots explain actual controls accessibly

Tutorial screenshots SHALL be fresh captures of actual Foundry UI with clearly legible boxes, arrows and/or numbered callouts identifying the relevant controls. Every annotation SHALL have a corresponding written explanation; images SHALL have descriptive alt text and SHALL not rely on color alone. The project SHALL retain reproducible capture and annotation instructions identifying the UI version, environment and example fixtures, without exposing private user data.

#### Scenario: Reader follows a highlighted control

- **WHEN** a screenshot highlights a field or button
- **THEN** the matching instruction SHALL explain what to enter or choose and the resulting behavior
- **AND** the annotation SHALL not obscure the field label or invent an unavailable action

### Requirement: Tutorials state house-rule automation boundaries

The authoring material SHALL distinguish the capabilities of the configured Item from the beta status of a shipped template. It SHALL explain at the relevant steps which consequences are automatic, which remain manual, and the scope of any marker, Encounter timing or matching-attack charge. It SHALL link the existing per-item coverage catalog and current in-game quick reference.

#### Scenario: Author adapts a partly automated spell

- **WHEN** an author adapts a spell with a marker or unimplemented rule clause
- **THEN** the guide SHALL distinguish the actual automated consequence from the manual remainder
- **AND** it SHALL not imply that a template's badge validates the edited house-rule Item

### Requirement: The Foundry journal is a complete illustrated tutorial

The bundled [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) SHALL include all four tutorials as [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) text pages with the full instruction text and system-local images. It SHALL retain the existing overview and reference pages.

#### Scenario: Reader opens the compendium journal

- **WHEN** a reader opens the bundled journal in Foundry
- **THEN** the overview SHALL point to the four exercise pages in the journal contents
- **AND** all tutorial images SHALL load from the installed system and have descriptive alt text
- **AND** the exercises SHALL remain readable without visiting an external website

### Requirement: Exercises teach summoning and enchanting

The bundled [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) SHALL include three additional illustrated [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) exercises for summoning a creature, summoning an Item and enchanting an owned Item.

#### Scenario: Reader practises a summon or enchantment

- **WHEN** a reader opens any new exercise
- **THEN** the page SHALL show the relevant editor settings and a supported outcome
- **AND** the page SHALL explain the target, duration and any permissions or manual rules that apply
