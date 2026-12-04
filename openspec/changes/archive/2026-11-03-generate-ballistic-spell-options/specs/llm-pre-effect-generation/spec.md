## ADDED Requirements

### Requirement: LLM review can write validated ballistic state

The generator SHALL accept an allowlisted `ballistic: {enabled: true}` proposal, show that [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) field independently in the GM review, and write it only after explicit acceptance through `Item.update`. It SHALL reject unknown keys, invalid values, stale source data, and unsupported interpretations. A recognized rule without a validated update SHALL be labeled manual.

#### Scenario: Ignifaxius ballistic rule is accepted

- **WHEN** the model proposes the ballistic rule from Ignifaxius and the GM selects that field
- **THEN** `system.ballistic.enabled` SHALL be true after save and reopen
- **AND** the review SHALL identify any separately manual consequences.

#### Scenario: Existing ballistic state is preserved

- **WHEN** a proposal omits `ballistic` or the GM does not select it
- **THEN** the Item's current ballistic state SHALL remain unchanged.

### Requirement: LLM review accepts supported profile-only spell forms

The generator SHALL validate an aimed-strike form with a supported attack penalty and hit-zone choice even when it has no Pre-Effect. It SHALL merge an accepted form by stable ID without deleting unrelated forms and SHALL reject conflicts or unsupported profile properties.

#### Scenario: Gezielter Strahl is generated

- **WHEN** a spell text describes “Gezielter Strahl” with -4 and player-chosen hit zone
- **THEN** the GM review SHALL show a structured form carrying both supported rules
- **AND** acceptance SHALL make that form available in the cast dialog.

#### Scenario: Existing form conflicts

- **WHEN** an Item already has a form with the proposed ID or an incompatible same-name form
- **THEN** the review SHALL require explicit resolution and SHALL NOT silently overwrite it.
