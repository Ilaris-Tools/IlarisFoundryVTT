## ADDED Requirements

### Requirement: Damage-derived side effects cannot be authored twice

The [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) editor SHALL show a configured damage-type side effect as read-only provenance, SHALL exclude its ID from independent side-effect choices, and SHALL omit an exact redundant explicit ID on the next Item save. Independent no-damage side effects SHALL remain authorable and SHALL retain their resistance path.

#### Scenario: Feuer already provides Nachbrennen

- **WHEN** a damage change uses a type configured to cause Nachbrennen
- **THEN** the editor SHALL show “Feuer → Nachbrennen” as automatic
- **AND** it SHALL NOT offer a second independent Nachbrennen choice for that Pre-Effect.

#### Scenario: Independent side effect remains possible

- **WHEN** an author adds Erfrieren without a damage change
- **THEN** the editor SHALL retain Erfrieren and its no-damage resistance configuration after save and reopen.
