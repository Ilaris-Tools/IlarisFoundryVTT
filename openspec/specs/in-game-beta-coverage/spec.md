## Purpose

In-game beta coverage labels and guidance grounded in the reviewed spell and liturgy catalog.

## Requirements

### Requirement: Shipped supernatural Items expose exact beta coverage in game

The system SHALL provide a generated registry for every reviewed spell and liturgy keyed by exact source pack and Item ID. When a shipped compendium [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) is opened in its [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), the sheet SHALL show the reviewed German beta category and description immediately after the name header and before rule text. The category SHALL come from the reviewed ledger, not from the Item name or a guess based on its Pre-Effects.

#### Scenario: Partial spell in its compendium

- **WHEN** a user opens a reviewed `Teilweise` spell from the shipped spell pack
- **THEN** the sheet SHALL show `Teilweise` and the source-specific description including the manual remainder before the rule-text controls

#### Scenario: Manual or deferred Item

- **WHEN** a user opens a reviewed Item classified `Manuell`, `Zurückgestellt`, or `Neue Logik nötig`
- **THEN** the sheet SHALL show that category without implying the after-roll effect is automatic

#### Scenario: Exact coverage survives duplicate names

- **WHEN** two source Items share a display name but have different pack/ID identities
- **THEN** each SHALL show only its own reviewed category

### Requirement: Owned copies show template coverage without claiming local equivalence

An owned [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) with explicit provenance to one reviewed shipped source SHALL show that source's category as `Stand der Kompendiumvorlage` and advise checking local house-rule edits. A house-rule Item without exact provenance SHALL not receive a shipped beta category merely because its name matches.

#### Scenario: Imported Item retains provenance

- **WHEN** a reviewed spell is imported onto an Actor and retains its source UUID
- **THEN** its sheet SHALL show the source template's category with the provenance qualifier

#### Scenario: Same-name house rule has no provenance

- **WHEN** a house-rule spell has the same name as a shipped source but no exact source UUID
- **THEN** its sheet SHALL make no shipped-coverage claim

### Requirement: Beta guidance is illustrated and derived from the reviewed catalog

The system documentation SHALL include a German text-and-image guide to complete, partial, marker-only, and manual/deferred spell outcomes, link to the full beta catalog, and explain that the `Automatisierung:` text names manual remainders. The generated in-game registry and catalog SHALL agree for all 814 reviewed pack/ID records.

#### Scenario: Reader needs a quick capability overview

- **WHEN** a player or GM opens the beta guide
- **THEN** representative images and short explanatory text SHALL show what Foundry handles and what remains at the table, with a link to the full per-Item catalog

#### Scenario: Generated outputs remain aligned

- **WHEN** the coverage generator runs in check mode
- **THEN** it SHALL fail if the published catalog or in-game registry differs from the reviewed ledger and source data
