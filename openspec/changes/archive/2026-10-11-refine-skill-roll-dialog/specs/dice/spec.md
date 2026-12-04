## ADDED Requirements

### Requirement: Skill roll dialog communicates and submits chosen modifiers

The skill roll dialog using [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html) SHALL describe talent options in rule-relevant plain German, show `Kein Talent ausgewählt` only before a conscious choice, submit the named `Hohe Qualität` value, and present `1W20` and `3W20` as one coherent selection. Existing talent and `select[id^="situation-"]` selectors SHALL remain valid. Existing roll math and color accents SHALL remain.

#### Scenario: Talent choice is explicit

- **WHEN** a user opens the dialog without choosing a talent option
- **THEN** the warning SHALL be visible
- **AND** choosing either valid talent state SHALL clear it without changing that state's rule effect

#### Scenario: Quality and die count are submitted

- **WHEN** a user enters `Hohe Qualität`, selects a W20 mode and submits a skill roll
- **THEN** both chosen values SHALL reach the roll calculation and resulting message exactly once
