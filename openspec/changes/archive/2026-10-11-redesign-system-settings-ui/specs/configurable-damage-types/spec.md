## ADDED Requirements

### Requirement: Damage type registry displays behavior and elemental effects in distinct columns

The settings UI backed by [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) SHALL list every currently configured damage type, showing all 14 entries in an untouched default world, under `Anzeigename`, `Wirkung`, `Elementarer Nebeneffekt`, `Schlüssel` and `Aktionen`. The column headings SHALL remain readable against their background in the active Foundry theme. It SHALL display each behavior as a separate readable chip and derive elemental side-effect display name and check attribute from the existing registry; technical keys remain stored unchanged. Icon actions SHALL have accessible names and `data-tooltip`.

#### Scenario: GM reviews default types

- **WHEN** a GM opens the damage-type registry with defaults
- **THEN** all 14 entries SHALL be present with display name before key, and the six elemental entries SHALL show their named side effects and check attributes rather than raw keys

#### Scenario: Custom type is edited

- **WHEN** the GM edits a custom type and reopens settings
- **THEN** its key and behavior SHALL persist and its row SHALL remain aligned under the same five headings

#### Scenario: GM reviews headings in a dark theme

- **WHEN** a GM opens the registry while Foundry uses a dark theme
- **THEN** all five headings SHALL remain legible against the table header without introducing a system-specific color palette
