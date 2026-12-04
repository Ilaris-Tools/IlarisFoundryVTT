## ADDED Requirements

### Requirement: GM can confirm a scoped reset of built-in side effects

The General settings UI SHALL offer a GM-only **Standard-Nebeneffekte und Zuordnungen zurücksetzen** action separate from **Fehlende Standard-Nebeneffekte ergänzen**. Before altering the settings dialog's working arrays, it SHALL show a [DialogV2.confirm](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) confirmation explaining that the six built-in side-effect definitions and the mappings of existing built-in elemental damage types will return to their defaults; custom definitions, custom damage types, other damage behavior, and unrelated settings will remain. It SHALL also explain that authored spells or custom damage types referencing a reset standard side-effect ID will use that restored definition. The confirmation SHALL state that the change is saved only after **Einstellungen speichern**.

#### Scenario: GM cancels confirmation

- **WHEN** the GM cancels or closes the confirmation
- **THEN** neither working registry nor either persisted world setting SHALL change

#### Scenario: GM confirms and reviews the preview

- **WHEN** the GM confirms the reset
- **THEN** the six built-in side-effect definitions SHALL have their default ID, label, check attribute, and behavior kind
- **AND** every existing built-in elemental damage type SHALL have its default side-effect ID and check-attribute override, including one that was explicitly unbound or rebound
- **AND** the settings dialog SHALL display the resulting rows before Save

#### Scenario: GM closes without saving

- **WHEN** the GM confirms the reset but closes the settings dialog without saving
- **THEN** the persisted `sideEffectDefinitions` and `damageTypes` values read through [ClientSettings.get](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) SHALL remain unchanged

#### Scenario: GM saves the confirmed reset

- **WHEN** the GM confirms the reset and saves the settings dialog
- **THEN** both updated registries SHALL persist through [ClientSettings.set](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) and display consistently after reopening

### Requirement: Scoped reset preserves non-target data

The reset SHALL preserve custom side-effect definitions, custom damage types, built-in damage-type labels, other damage-type behavior flags, unrelated settings, and authored Pre-Effects. It SHALL NOT recreate a removed built-in damage type. The reset SHALL be idempotent and SHALL NOT mutate its input arrays.

#### Scenario: Custom and removed entries coexist with modified defaults

- **WHEN** a world has a custom side effect and damage type, modified standard definitions, a removed built-in elemental damage type, and non-default healing or armor behavior
- **THEN** the reset SHALL restore only the six built-in definitions and mappings of elemental types still present
- **AND** the custom entries, removed type, labels, and other behavior values SHALL remain as they were

#### Scenario: Reset is repeated

- **WHEN** the GM applies the reset twice to a valid working state
- **THEN** the second result SHALL equal the first and SHALL NOT create duplicate definitions or damage types

#### Scenario: Custom label conflicts with a restored default

- **WHEN** a preserved custom side-effect definition uses a display label that would duplicate a restored built-in label
- **THEN** the reset SHALL report the conflict in German and SHALL leave both working registries unchanged
