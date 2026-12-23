# Target Selection Usability

## Purpose

Keep target selection accessible and manageable on crowded scenes.

## Requirements

### Requirement: Target picker remains usable on crowded scenes

The target picker SHALL fit within the available viewport, expose its confirmation and cancellation controls without scrolling the entire window, and provide an independently scrollable list. It SHALL expose selection state through accessible labels and controls.

#### Scenario: Many targets on a small viewport

- **WHEN** a scene contains more eligible targets than fit in the viewport
- **THEN** the user SHALL be able to scroll to the first and last list entries and use both dialog actions throughout.

### Requirement: Search and filter eligible targets

The picker SHALL initially display all targets eligible under the existing selection rules. It SHALL provide case-insensitive name search, independent encounter and disposition filters, and distance/name sorting. Filters SHALL combine without broadening the eligible candidate set. Empty results SHALL explain how to restore the list.

#### Scenario: Search and disposition filter

- **WHEN** a user enters part of a token name and selects a disposition
- **THEN** only eligible tokens matching both criteria SHALL appear.

#### Scenario: No matching target

- **WHEN** the current search and filters match no eligible tokens
- **THEN** the dialog SHALL present an empty state and a way to clear the search and filters.

### Requirement: Filter targets by viewed encounter

The picker SHALL offer a filter for the currently viewed [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), matching eligible scene tokens to combatants by scene and token identity. It SHALL respect player-visible combatant membership and SHALL not reveal hidden tokens or hidden combatant membership.

#### Scenario: Encounter has not started

- **WHEN** a viewed encounter contains an eligible scene token without initiative or has not started
- **THEN** the encounter filter SHALL include that token, subject to visibility.

#### Scenario: No usable viewed encounter

- **WHEN** there is no viewed encounter applicable to the current scene
- **THEN** the encounter filter SHALL be unavailable with an explanation and all eligible targets SHALL remain selectable.

#### Scenario: Hidden combatant

- **WHEN** a player uses the filter
- **THEN** the dialog SHALL NOT reveal hidden combatant membership or add a token excluded by the existing eligibility rules.

### Requirement: Preserve selections while refining the list

The picker SHALL retain each selected scene token independently of the visible filtered rows and SHALL indicate the total selected count. On confirmation it SHALL preserve the existing callback and [Token](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Token.html) targeting contracts, excluding selections that have ceased to be eligible. Cancellation SHALL retain existing target state.

#### Scenario: Selected target is filtered out

- **WHEN** a selected target is hidden by a search or filter and the user confirms
- **THEN** that target SHALL remain selected and be included in the resulting Foundry targets and callback.

#### Scenario: Two tokens share one actor

- **WHEN** two eligible tokens represent the same actor or have the same name
- **THEN** selecting one SHALL NOT implicitly select or deselect the other.

#### Scenario: Self-target and encounter filter

- **WHEN** the user enables the encounter or disposition filter
- **THEN** the existing self-target option SHALL remain available independently of encounter membership and disposition.

#### Scenario: Selection becomes invalid

- **WHEN** a selected token is removed or becomes hidden before confirmation
- **THEN** it SHALL NOT be included in the confirmed targets.

### Requirement: Target picker supports window resizing

The target picker SHALL open at a substantial viewport-bounded height and SHALL allow the user to resize it using [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) window controls. The list SHALL adapt to the available height while actions remain accessible and selected targets remain selected.

#### Scenario: Resize a crowded target picker

- **WHEN** a user opens the picker and resizes it smaller and then larger
- **THEN** the target list SHALL adapt to the available height, the action controls SHALL remain accessible, and existing selections SHALL remain selected.
