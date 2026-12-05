## ADDED Requirements

### Requirement: GM separately resets existing and restores missing built-in damage types

The General tab of the [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) Ilaris settings dialog SHALL offer GM-only **Standard-Schadensarten zurücksetzen** and **Fehlende Standard-Schadensarten wiederherstellen** actions beside the damage-type registry. Both actions SHALL require [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), change only the dialog's working registry, preserve custom types, and persist only when Save writes `damageTypes` through [ClientSettings.set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). Built-ins SHALL be identified by stable `value` key, not editable label.

#### Scenario: Reset a rebound built-in type

- **WHEN** a GM has changed `FEUER` to use `fesseln` and confirms **Standard-Schadensarten zurücksetzen**
- **THEN** the present `FEUER` entry SHALL regain its complete default label and behavior, including `elementalSideEffect: "nachbrennen"` and its default check-attribute override
- **AND** all other present built-ins SHALL regain their complete defaults
- **AND** deleted built-ins SHALL remain deleted and custom types SHALL remain unchanged

#### Scenario: Restore missing built-in types

- **WHEN** a GM confirms **Fehlende Standard-Schadensarten wiederherstellen**
- **THEN** only absent built-in types SHALL be added with complete default fields in default order after existing entries
- **AND** every present built-in and custom type SHALL remain unchanged

#### Scenario: Referenced default side effect is absent

- **WHEN** either damage-type action would produce a mapping to a standard side-effect ID missing from the staged `sideEffectDefinitions` registry
- **THEN** the confirmation SHALL identify each affected damage type and missing side effect by visible name and technical key
- **AND** it SHALL explain that the mapped side-effect rule will remain unavailable until that definition is restored
- **AND** the GM SHALL be able to confirm and stage the damage-type change without restoring or changing any side-effect definition
- **AND** the list SHALL keep the unresolved reference visible for repair

#### Scenario: Cancel or close without Save

- **WHEN** the GM cancels a confirmation or closes Ilaris settings after confirming without Save
- **THEN** the persisted `damageTypes` SHALL remain unchanged

#### Scenario: Repeating either action

- **WHEN** a GM repeats either action on a valid draft without intervening edits
- **THEN** the second result SHALL equal the first and SHALL contain no duplicate keys

## REMOVED Requirements

### Requirement: Missing default elemental mappings can be restored deliberately

**Reason:** The former empty-mapping repair control was replaced by the separate reset-present and restore-missing actions for full damage-type entries.

**Migration:** Use **Standard-Schadensarten zurücksetzen** to restore every field of existing built-ins, including their default side-effect mapping, or **Fehlende Standard-Schadensarten wiederherstellen** for absent built-ins. Both actions warn about unresolved side-effect references without changing the side-effect registry.
