## ADDED Requirements

### Requirement: The beta upgrade dialog opens the bundled journal

The v14.2 breaking-change source SHALL declare its Foundry tutorial reference and preserve the rendered upgrade guidance. The generator SHALL emit a version-specific journal link in the visible upgrade content and retain the same reference for the one-time world chat announcement in later builds. The [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) SHALL use the native [TextEditor](https://foundryvtt.com/api/v14/classes/foundry.applications.ux.TextEditor.html) content-link flow to open the existing [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) under **Hilfe & Dokumentation → Guides & Tutorials → Übersicht: Zauber, Liturgien & Pre-Effects**.

#### Scenario: An upgraded user opens the journal

- **WHEN** a GM or a player with journal access opens the generated v14.2 upgrade dialog
- **THEN** the dialog SHALL show the clickable journal reference after the character update, house-rule, and beta guidance
- **AND** clicking it SHALL open the bundled journal and SHALL leave acknowledgement available to the user

#### Scenario: Web changelog remains readable

- **WHEN** a reader opens the source changelog in a web renderer
- **THEN** the visible directions SHALL use the current Foundry menu path and offer the web guide without displaying raw Foundry UUID syntax for the new entry

#### Scenario: Major-release metadata remains compatible

- **WHEN** the generator processes an existing major release with a plain tutorial metadata declaration
- **THEN** the existing major-release metadata and import-required behavior SHALL be preserved

#### Scenario: A later release preserves the chat reference

- **WHEN** the generator builds v14.3 or later from a changelog containing the historical v14.2 declaration
- **THEN** it SHALL ship the beta journal announcement reference even if the current release has no breaking-change block
- **AND** the current release dialog SHALL use its own release's content
