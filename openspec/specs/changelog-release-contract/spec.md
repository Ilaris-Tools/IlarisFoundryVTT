## Purpose

Validated release metadata and static changelog-template generation.

## Requirements

### Requirement: Canonical changelog release structure

The release generator SHALL validate that the current system version has a `## v<major>` heading, a matching `### v<major>.<minor>` release heading, and a breaking-change section using the canonical heading recognized by the generator.

#### Scenario: Valid major and release headings

- **WHEN** `CHANGELOG.md` contains matching major and major.minor headings for `system.json`
- **THEN** generation SHALL continue and identify the release block deterministically

#### Scenario: Missing major heading fails generation

- **WHEN** the current system major has no `## v<major>` heading
- **THEN** generation SHALL fail with the missing-heading location and expected version

#### Scenario: Missing release heading fails generation

- **WHEN** the current system major.minor has no matching `### v<major>.<minor>` heading
- **THEN** generation SHALL fail with the expected release version

### Requirement: Explicit character-import disclaimer

A release with breaking changes SHALL declare `Import erforderlich: Ja` or `Import erforderlich: Nein`. The generator SHALL preserve this status in generated breaking-change data and SHALL render the prominent German re-import disclaimer only for `Ja`.

#### Scenario: Import required is declared

- **WHEN** a breaking-change section declares `Import erforderlich: Ja`
- **THEN** generated output SHALL contain a prominent disclaimer instructing users to re-import characters

#### Scenario: Import not required is declared

- **WHEN** a breaking-change section declares `Import erforderlich: Nein`
- **THEN** generated output SHALL omit the re-import-required disclaimer while retaining the breaking-change details

#### Scenario: Import status is missing

- **WHEN** a breaking-change section lacks the import marker or uses an unsupported value
- **THEN** generation SHALL fail with the accepted marker syntax

### Requirement: Version-specific generated template

The generator SHALL write exactly one current `breaking-changes-<major>.<minor>.hbs` artifact containing HTML converted from the validated release block and SHALL remove stale generated templates according to the existing cleanup policy.

#### Scenario: Current template generated

- **WHEN** generation succeeds for the current system version
- **THEN** the current version-specific Handlebars template SHALL exist and contain enriched-ready HTML

#### Scenario: No stale template remains

- **WHEN** a newer release template is generated
- **THEN** templates for superseded versions SHALL be removed according to the documented build policy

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
