## Purpose

Define reviewable AI-assisted authoring of Vorteil effects.

## Requirements

### Requirement: Reviewable Vorteil effect proposals

An authorized author SHALL be able to request a proposal from a Vorteil description and review supported transferable [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) components and unsupported or manual rules before saving.

#### Scenario: Generate a situational bonus

- **WHEN** a configured AI proposes +2 Überreden in Rededuell for a Vorteil
- **THEN** the review SHALL identify target, value, condition, source and any manual parts
- **AND** accepting the component SHALL create an editable transferable effect on the [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html)

#### Scenario: Unsupported or ambiguous rule

- **WHEN** a proposal contains an unsupported calculation or an unknown situation
- **THEN** the review SHALL identify the unresolved portion and SHALL not silently save an invented effect or catalogue entry

#### Scenario: Preserve existing effects

- **WHEN** generation fails, is cancelled, or selected components are accepted
- **THEN** existing effects SHALL remain unless the author explicitly chooses a supported replacement action

### Requirement: Shared situation and skill catalogues

The generator SHALL use the configured skill, talent and situation catalogues and validate proposed references. It SHALL work with the existing catalogue before configurable situations are available.

#### Scenario: Custom situation

- **WHEN** a valid configured house-rule situation is referenced
- **THEN** the author SHALL be able to select it in the proposal and save its stable identifier

### Requirement: Illustrated Vorteil tutorial

The system SHALL provide a discoverable illustrated German [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) explaining AI configuration, generation, review, manual limitations and verification with a practical Vorteil example.

#### Scenario: Follow the exercise

- **WHEN** the reader follows the tutorial
- **THEN** real screenshots and instructions SHALL lead through generating, reviewing and testing an effect
