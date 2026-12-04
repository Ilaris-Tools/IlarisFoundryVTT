## ADDED Requirements

### Requirement: Reference pages illustrate the relevant controls

The bundled Pre-Effect [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) SHALL retain the existing [JournalEntryPage](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) content and show system-local Foundry captures beside the automation, resistance and creature summoning explanations. Each capture SHALL have a caption and descriptive alt text.

#### Scenario: Reader looks up an action without opening an exercise

- **WHEN** a reader opens an illustrated reference page from the compendium
- **THEN** the relevant control screenshot SHALL load directly in the page
- **AND** the existing reference text and tutorials SHALL remain available
