## ADDED Requirements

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
