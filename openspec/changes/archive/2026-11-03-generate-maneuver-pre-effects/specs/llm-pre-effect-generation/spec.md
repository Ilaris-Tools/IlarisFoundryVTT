## ADDED Requirements

### Requirement: GM can review a maneuver Pre-Effect proposal

The [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) for `manoever` SHALL offer a GM-only generator action before Automation when LLM settings are configured. It SHALL show source-rule assessment and old/new `system.preEffects` before an explicit selective [Item.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) action. Cancel, unsupported output, and stale source data SHALL leave the Item unchanged.

#### Scenario: GM accepts a supported proposal

- **WHEN** a GM generates a valid confirmed-hit maneuver effect and accepts it
- **THEN** only `system.preEffects` changes and the saved effect remains visible after reopening the Item.

#### Scenario: Player or cancellation

- **WHEN** a player opens the maneuver Item or a GM closes a proposal
- **THEN** the player has no generator action and closing the proposal leaves the Item unchanged.

#### Scenario: Spell-only or ambiguous output

- **WHEN** the model proposes a zone, ballistic field, spell modification, unknown target, or unsupported trigger for a maneuver
- **THEN** the validator SHALL reject the unsafe update and the review SHALL identify the manual rule.
