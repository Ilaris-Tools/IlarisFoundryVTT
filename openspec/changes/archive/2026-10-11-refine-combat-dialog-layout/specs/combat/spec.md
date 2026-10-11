## ADDED Requirements

### Requirement: Combat roll dialogs group inputs and expose semantic actions

Existing combat dialogs built on [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) SHALL display German roll-mode labels while retaining their submitted values, show explanations directly below their controls, group `Bannung beschworener Wesenheit` with guidance, and present `Manöver` as a heading over a collapsible list. Their established result-card accents and calculations SHALL remain unchanged.

#### Scenario: Roll mode and maneuver are inspected

- **WHEN** a user opens an attack or supernatural roll dialog
- **THEN** the roll mode SHALL have a German display label, and `Manöver` SHALL name the expandable list rather than include an `AUSKLAPPEN` suffix

#### Scenario: Target selection changes

- **WHEN** target selection is unavailable in a supernatural dialog
- **THEN** Magieresistenz SHALL remain available and the banishment controls SHALL retain their own labeled group

#### Scenario: Result actions are activated

- **WHEN** the user activates a clickable result summary
- **THEN** it SHALL be a button that invokes the same roll action and produces the same calculation as before

#### Scenario: Ranged size and spell summary are shown

- **WHEN** a ranged size-class result or spell result is displayed
- **THEN** the size-class result SHALL not be mislabeled `Manöver`, and the spell result SHALL retain its existing visual accent without depending on a talent-specific semantic class
