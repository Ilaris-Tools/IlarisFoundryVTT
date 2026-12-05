## ADDED Requirements

### Requirement: Summon Item authors select named compendium sources

The summon Item editor in [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) SHALL autocomplete source names from compatible entries in configured [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) indexes. It SHALL show the selected name and persist the source UUID and name. Duplicate names SHALL remain distinguishable in the suggestions. The UUID SHALL remain the runtime source identity.

#### Scenario: An author chooses a source by name

- **WHEN** an author selects a valid suggestion for the source kind and reopens the editor
- **THEN** the input SHALL show the Item name
- **AND** the Item SHALL retain the matched UUID and name internally

#### Scenario: Existing sources remain safe

- **WHEN** an author opens an existing UUID-only entry
- **THEN** a matching available source SHALL be shown by name
- **AND** unavailable sources and invalid text SHALL NOT silently replace the saved UUID
- **AND** changing the source kind SHALL clear the old selection
