## MODIFIED Requirements

### Requirement: Deferred candidates are separated from active inventory

The spell/liturgy effect inventory SHALL distinguish unsupported full mechanics from supported partial source data. A source whose core requires unavailable runtime logic SHALL remain outside the active implementation set and point to the deferred-mechanics documentation; its compendium `_source` [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL remain unchanged by this data pass. A source with a safely authorable partial effect or marker SHALL appear in the active set only when its omitted mechanics and manual handling are explicitly recorded. Deferred mechanics SHALL NOT be described as automated merely because the same source has a marker or a supported numeric slice.

#### Scenario: Deferred mechanics remain discoverable

- **WHEN** a contributor reviews the inventory after this change
- **THEN** it SHALL identify moving zones, delayed triggers, repeated damage, conditional modifiers, resource drains, and next-roll-only effects as deferred where no current profile covers them
- **AND** it SHALL link to the deferred-mechanics note
- **AND** source Items whose core is unsupported SHALL remain present and unchanged

#### Scenario: Supported slice does not erase a deferred rule

- **WHEN** a partially authored source is listed as active because it has a supported marker or numeric effect
- **THEN** the inventory SHALL also name the unsupported rule and its manual handling
- **AND** the source SHALL NOT be counted as fully automated

## ADDED Requirements

### Requirement: Required spell forms are validated when casting

A spell dialog with a required form group SHALL allow the player to view and choose a form without emitting an error during initial render or modifier-summary preview. An attempted cast with no form selected SHALL retain the existing visible validation error and SHALL NOT apply the spell. The dialog SHALL apply the chosen form after a valid cast.

#### Scenario: Player opens Attributo and chooses an attribute

- **WHEN** the player opens _Attributo_ with no attribute selected
- **THEN** the dialog SHALL show the available choices without an error notification
- **AND WHEN** the player selects one attribute and casts successfully
- **THEN** the corresponding attribute and related-skill bonuses SHALL be applied

#### Scenario: Player tries to cast without the required form

- **WHEN** the player attempts to cast _Attributo_ without selecting an attribute
- **THEN** the dialog SHALL show the required-form validation error
- **AND** no spell effect SHALL be applied

### Requirement: Persistent-zone draft cleanup is idempotent during dialog close

When a successful persistent-zone cast and a near-simultaneous dialog close both request deletion of the same placement draft, the system SHALL issue one draft deletion and retain the final Region. Closing the dialog SHALL NOT produce a missing-Region error notification.

#### Scenario: Player closes the Solidirid dialog immediately after casting

- **WHEN** a player places the _Solidirid_ zone, casts successfully, and immediately closes the dialog
- **THEN** the final Region SHALL remain on the Scene
- **AND** the placement draft SHALL be deleted once
- **AND** no missing-Region notification SHALL appear
