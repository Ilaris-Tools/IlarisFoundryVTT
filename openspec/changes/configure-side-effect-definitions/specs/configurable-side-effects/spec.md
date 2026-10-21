## ADDED Requirements

### Requirement: World-configured side-effect definitions

The system SHALL register a world-scoped `sideEffectDefinitions` setting through [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) containing definitions with stable ID, German label, default check attribute, and a `behaviorKind` selected from the six implemented behaviors. The six historical IDs SHALL be defaults.

#### Scenario: GM configures a definition

- **WHEN** a GM adds or edits a side-effect definition in Ilaris Settings
- **THEN** a valid definition SHALL persist and be available to damage types and Pre-Effects
- **AND** duplicate IDs, duplicate labels, unsupported behavior kinds, and invalid technical IDs SHALL be rejected
- **AND** an existing ID SHALL be immutable during editing

#### Scenario: Existing reference prevents deletion

- **WHEN** a GM attempts to delete a definition referenced by a configured damage type or authored Pre-Effect
- **THEN** the settings UI SHALL refuse deletion and explain which ID is in use

### Requirement: Searchable, validated side-effect binding

The damage-type editor SHALL offer searchable completion of configured side-effect labels in [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html). It SHALL store the selected stable ID, not the visible label, and SHALL reject new unmatched text.

#### Scenario: Visible name selects a stable ID

- **WHEN** a GM chooses `Nachbrennen` for damage type `FEUER`
- **THEN** the saved `behavior.elementalSideEffect` SHALL be `nachbrennen`
- **AND** reopening the editor SHALL display `Nachbrennen`

#### Scenario: Unknown text is submitted

- **WHEN** a GM types an unconfigured side-effect name
- **THEN** the editor SHALL reject the submission with an actionable German message
- **AND** the damage-type mapping SHALL remain unchanged

#### Scenario: Historical unknown ID is opened

- **WHEN** a saved damage type references an unknown ID
- **THEN** the editor SHALL display the unresolved ID for repair
- **AND** opening and saving unrelated fields SHALL NOT erase that ID

### Requirement: Pre-Effect choices follow configured definitions

The Pre-Effect editor SHALL call the section `Nebeneffekte`, list configured definitions, and offer associated damage types only if they map to a valid definition.

#### Scenario: GM configures a new supported alias

- **WHEN** a definition with a new ID mapped to one of the six behavior kinds is saved
- **THEN** a Pre-Effect editor SHALL display its label as a choice
- **AND** a damage type mapped to that ID SHALL appear in the associated damage-type selector

#### Scenario: Orphan authored ID

- **WHEN** an existing Pre-Effect references an ID absent from the registry
- **THEN** the editor SHALL show that ID as unresolved and selected so editing another field does not delete it
