## MODIFIED Requirements

### Requirement: The guide states the remaining manual mechanics

The guide SHALL identify that Pre-Effects automate only their configured, supported consequences and SHALL distinguish currently supported examples from remaining manual mechanics. In particular, it SHALL explain that matching-attack charges are a specific supported case rather than a general next-relevant-roll consumption mechanism; supported zone entry, traversal or periodic behavior SHALL not be described as universally manual, while any unimplemented movement, repositioning or rule-specific consequence remains manual. Claims about target-category restrictions, distance effects and comparable mechanics SHALL reflect the actual post-review implementation and the specific Item's configuration. The [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) SHALL use current UI labels and link or refer to the illustrated authoring tutorials without removing existing accurate quick-reference material.

#### Scenario: A GM configures a next-roll-only miracle

- **WHEN** a GM consults the guide for a next-relevant-roll-only effect
- **THEN** the guide SHALL not describe a timed Active Effect as automatic one-roll consumption
- **AND** it SHALL direct the GM to handle that consequence manually unless the specific supported trigger applies

#### Scenario: A GM checks a wall traversal

- **WHEN** a GM consults the guide for a configured supported wall traversal
- **THEN** the guide SHALL distinguish the supported trigger and automatic consequence from any manual movement or rule-specific decision
