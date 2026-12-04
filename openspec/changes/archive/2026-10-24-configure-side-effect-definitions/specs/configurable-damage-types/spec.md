## ADDED Requirements

### Requirement: Damage-type keys are valid stable identifiers

The settings editor SHALL require nonempty unique damage-type keys containing only letters, digits, and underscores, and SHALL explain this rule in German. Existing default keys SHALL remain valid.

#### Scenario: GM enters an invalid key

- **WHEN** the key contains a space, punctuation other than underscore, or duplicates another configured key
- **THEN** [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) submission SHALL be rejected without changing the registry

### Requirement: Missing default elemental mappings can be restored deliberately

The General settings UI SHALL offer a GM action to fill absent side-effect mappings for the six built-in elemental damage types while preserving explicit valid mappings and custom damage types.

#### Scenario: Legacy FEUER has no mapping

- **WHEN** the GM invokes the repair action on a registry containing `FEUER` without a side-effect ID
- **THEN** the working settings list SHALL map it to `nachbrennen` and `KO` for review before the main Save action
- **AND** the action SHALL NOT alter unrelated or explicitly mapped types

#### Scenario: GM cancels settings after repair

- **WHEN** the GM closes the settings dialog without saving
- **THEN** the world `damageTypes` setting SHALL remain unchanged
