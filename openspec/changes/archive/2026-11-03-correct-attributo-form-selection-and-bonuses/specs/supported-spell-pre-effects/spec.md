## MODIFIED Requirements

### Requirement: Required spell forms are validated when casting

A spell dialog with a required form group SHALL allow the player to view and choose a form without emitting an error during initial render or modifier-summary preview. Attributo SHALL declare a valid default attribute form and SHALL apply it when the dialog opens unless the player chooses another attribute. An attempted cast with no valid form in a group lacking a default SHALL retain the visible validation error and SHALL NOT apply the spell. The dialog SHALL apply the effective chosen form after a valid cast.

#### Scenario: Player opens Attributo

- **WHEN** the player opens Attributo with no prior attribute selection
- **THEN** the dialog SHALL show MU selected without an error notification
- **AND WHEN** the player chooses another attribute and casts successfully
- **THEN** the newly chosen form SHALL apply instead of MU.

#### Scenario: Player tries to cast a required group without a default

- **WHEN** a required form group has no valid default and the player casts without selecting a form
- **THEN** the dialog SHALL show the required-form validation error
- **AND** no spell effect SHALL be applied.

### Requirement: Attributo separates attribute and related-skill bonuses

Each Attributo form on a shipped [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL grant +2 to direct probes of its chosen attribute and +1 to all Fertigkeit probes whose base attributes include it. A single roll SHALL NOT receive both contributions. The rule SHALL remain true under Ilaris and Foundry world stacking modes and under Mächtige Magie scaling.

#### Scenario: MU and related skill

- **WHEN** MU is selected and the target makes a direct MU probe followed by a skill probe whose base attributes include MU
- **THEN** the direct MU probe SHALL receive +2 and the skill probe SHALL receive +1, before any Mächtige scaling.

#### Scenario: Unrelated skill

- **WHEN** the same effect is active and a skill probe has no MU base attribute
- **THEN** neither Attributo modifier SHALL apply.
