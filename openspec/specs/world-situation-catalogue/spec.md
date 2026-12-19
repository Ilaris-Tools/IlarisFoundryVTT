## Purpose

Define configurable world situations and their use in roll dialogs and tutorials.

## Requirements

### Requirement: World configurable situations

The system SHALL provide a shared catalogue via [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), with stable IDs, searchable labels, categories, directed implications and exclusive groups. Existing IDs and unknown references SHALL remain recoverable.

The default catalogue SHALL include the known social, environmental, combat, perception and ability-related situations from the exploration. A catalogue entry SHALL not by itself create a modifier or imply automatic computation of wounds, die results or hit history.

#### Scenario: Add and find a house rule

- **WHEN** an authorized user creates Unter Wasser in the catalogue
- **THEN** the situation SHALL be searchable in ActiveEffect and Pre-Effect authoring and usable by roll dialogs

#### Scenario: Invalid relation

- **WHEN** saving a cycle or missing parent
- **THEN** the catalogue SHALL reject the change and preserve the previous definitions

### Requirement: Relevant multiple situations across actions

The [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) roll dialogs SHALL offer relevant distinct situations for skill, talent, attribute, supernatural, AT, VT and TP modifiers and resolve them with existing source and stacking rules.

#### Scenario: Multiple matching effects

- **WHEN** Vorausschauend I and II apply to Überreden in a Rededuell
- **THEN** Rededuell SHALL appear once and the result SHALL show both +2 sources and a +4 total

#### Scenario: One-way implication and target filtering

- **WHEN** Abwarten im Rededuell is selected for a direct MU check
- **THEN** Rededuell SHALL also be active, Bedächtig SHALL apply, and a bonus limited to Überreden SHALL not apply

#### Scenario: Waiting on an Überreden probe

- **WHEN** Abwarten im Rededuell is selected for an Überreden probe
- **THEN** Bedächtig SHALL apply and matching Rededuell bonuses SHALL also apply

#### Scenario: Damage condition

- **WHEN** a relevant weapon effect grants +1W6 TP against an unholy target and the user selects that condition
- **THEN** preview and damage roll SHALL include the bonus only for the corresponding attack

### Requirement: Illustrated tutorial

The system SHALL provide a discoverable illustrated German [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) explaining catalogue configuration, modifier authoring, implications, multiple conditions and combat, with real screenshots and exercises.

#### Scenario: User follows the tutorial

- **WHEN** a reader follows the house-rule exercise in Foundry
- **THEN** the images and text SHALL show how to configure and apply the condition and inspect its sources
