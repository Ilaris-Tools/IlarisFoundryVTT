## MODIFIED Requirements

### Requirement: ActiveEffect configuration dialog

The system SHALL provide `IlarisActiveEffectConfig` extending [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html) with exactly four uniquely identified tabs in this order: `Details`, `Dauer`, `Modifikatoren`, `Änderungen`. The `Dauer` tab SHALL expose both Ilaris timing and editable Core Foundry duration fields, with the Core fields clearly marked as having no effect on Ilaris Initiativephase mechanics. Tab names SHALL be the main headings, subgroup legends SHALL be inside fieldsets, and the submit footer SHALL remain outside scrollable tab content.

#### Scenario: Four tabs render

- **WHEN** an IlarisActiveEffect configuration sheet is opened
- **THEN** the sheet SHALL render exactly four tabs in the stated order with one label and one ID each

#### Scenario: Duration type selection

- **WHEN** the user configures Ilaris timing on the effect
- **THEN** the UI SHALL offer `Keine (Standard)`, `Eigener Zug` (`ownerTurns`) and `Unbegrenzt` (`infinite`)

#### Scenario: Expiry point selection

- **WHEN** `durationType` is `ownerTurns`
- **THEN** the UI SHALL offer `expiresOn` choices: `turnStart` (expires at beginning of owner's turn) and `turnEnd` (expires at end of owner's turn)

#### Scenario: Core duration remains editable

- **WHEN** the user edits `duration.value`, `duration.units` or `duration.expiry`, saves and reopens the effect
- **THEN** those [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) values SHALL persist and a visible note SHALL state that Ilaris mechanics use Initiativephasen instead

#### Scenario: Attribute key autocomplete

- **WHEN** editing an effect change key
- **THEN** the sheet SHALL provide a `<datalist>` of valid attribute keys by recursively walking all registered Actor TypeDataModel schemas

#### Scenario: Long original duration shows its Ilaris hour or day equivalent

- **WHEN** an owner-turn effect has `originalValue` greater than 100 Initiativephasen
- **THEN** the duration tab SHALL keep the exact editable Initiativephase value visible
- **AND** it SHALL render a supplementary German equivalent in hours when the value is below 23,040 Initiativephasen and in days when it is at least 23,040 Initiativephasen

#### Scenario: Long remaining duration shows its Ilaris hour or day equivalent

- **WHEN** an owner-turn effect has `remaining` greater than 100 Initiativephasen
- **THEN** the duration tab SHALL keep the exact editable Initiativephase value visible
- **AND** it SHALL render the same supplementary German hours/days equivalent for the current remaining value

#### Scenario: Short duration does not show a redundant equivalent

- **WHEN** an owner-turn effect has an original or remaining value of 100 Initiativephasen or fewer
- **THEN** the duration tab SHALL not render a supplementary hours/days value for that field

#### Scenario: Long tab content does not displace save action

- **WHEN** a user scrolls a long modifier or duration tab
- **THEN** the submit footer SHALL remain outside the scrolling content and each `<legend>` SHALL belong to a `<fieldset>`
