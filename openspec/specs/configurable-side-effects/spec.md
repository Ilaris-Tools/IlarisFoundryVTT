## Purpose

World-configured elemental side-effect definitions, authoring controls, and supported rule outcomes.

## Requirements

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

### Requirement: GM sees the rule outcome of each side-effect behavior

The GM-facing side-effect definition editor, presented through [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), and the General-settings list rendered by [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) SHALL label the `behaviorKind` field **Regelwirkung** and display the consequence of each of the six implemented kinds rather than repeating the default side-effect name. The option values and persisted definition shape SHALL remain unchanged.

#### Scenario: Six implemented outcomes are distinguishable

- **WHEN** a GM opens the Regelwirkung selection for a new or existing side-effect definition
- **THEN** the six choices SHALL describe, respectively, one Wunde after four owner initiative phases, one point of Erschöpfung, a two-phase Handlungsunfähig marker, a four-phase Gefesselt marker, the Sehr schlechte Position (Liegend) condition, and four Schritt of table-managed displacement
- **AND** marker-only or manual displacement limits SHALL be visible in the relevant descriptions
- **AND** the descriptions SHALL NOT claim a fixed check attribute or difficulty

#### Scenario: Custom name is separate from selected outcome

- **WHEN** a GM gives a new side effect a custom Anzeigename and selects the visible delayed-Wunde outcome
- **THEN** the editor SHALL submit the existing technical `nachbrennen` behavior kind through `DialogV2.input`
- **AND** the settings list SHALL show the custom Anzeigename beside the delayed-Wunde Regelwirkung
- **AND** saving and reopening SHALL retain the custom name and the same technical `behaviorKind` value through [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html)

#### Scenario: Consequences remain readable in the settings list

- **WHEN** the six default definitions appear in the General-settings list at the standard dialog width
- **THEN** the Regelwirkung column SHALL show their consequence descriptions without clipping them or obscuring Key, Prüfattribut, or edit/delete actions
- **AND** the column order SHALL remain Anzeigename, Regelwirkung, Prüfattribut, Key, Aktionen

### Requirement: GM separately resets existing and restores missing built-in side effects

The General tab of the [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) Ilaris settings dialog SHALL offer GM-only **Standard-Nebeneffekte zurücksetzen** and **Fehlende Standard-Nebeneffekte wiederherstellen** actions beside the side-effect registry. Both actions SHALL require [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), change only the dialog's working registry, preserve custom definitions, and persist only when Save writes `sideEffectDefinitions` through [ClientSettings.set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). Built-ins SHALL be identified by stable ID, not editable label.

#### Scenario: Reset existing built-ins

- **WHEN** a GM confirms **Standard-Nebeneffekte zurücksetzen** with altered and deleted built-in definitions
- **THEN** each present built-in SHALL regain its complete default ID, label, check attribute, and behavior kind
- **AND** deleted built-ins SHALL remain deleted
- **AND** custom definitions SHALL remain unchanged

#### Scenario: Restore missing built-ins

- **WHEN** a GM confirms **Fehlende Standard-Nebeneffekte wiederherstellen**
- **THEN** each absent built-in SHALL be added with its complete default fields in default order after the existing entries
- **AND** present built-ins and custom definitions SHALL remain unchanged

#### Scenario: Invalid restored label conflicts with custom definition

- **WHEN** a custom definition already uses a label that would duplicate a restored or reset built-in label
- **THEN** validation SHALL report the conflict in German and SHALL NOT partially change the working registry

#### Scenario: Cancel or close without Save

- **WHEN** the GM cancels a confirmation or closes Ilaris settings after confirming without Save
- **THEN** the persisted `sideEffectDefinitions` SHALL remain unchanged

#### Scenario: Repeating either action

- **WHEN** a GM repeats either action on a valid draft without intervening edits
- **THEN** the second result SHALL equal the first and SHALL contain no duplicate IDs
