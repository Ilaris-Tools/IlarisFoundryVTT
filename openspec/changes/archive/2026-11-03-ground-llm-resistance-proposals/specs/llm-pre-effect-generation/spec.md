## ADDED Requirements

### Requirement: Generated resistance names are grounded in configured rules data

The generator SHALL read configured skill and talent pack indexes and SHALL validate a proposed `avoidTest.fertigkeit` and `avoidTest.talent` against their recorded relationship before offering an [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) update. Missing, mismatched, or unavailable entries SHALL be explained in the GM review and SHALL NOT be accepted as an automatic resistance choice.

#### Scenario: Wahrnehmung and Wachsamkeit

- **WHEN** the source rule says `Wahrnehmung (Wachsamkeit)` and the configured catalog records Wachsamkeit as a talent of Wahrnehmung
- **THEN** the proposal uses `fertigkeit: Wahrnehmung` and `talent: Wachsamkeit`, and the Item editor offers both valid selections.

#### Scenario: Wrong or unavailable pair

- **WHEN** the model returns Wachsamkeit as a skill, pairs it with another skill, or the selected catalog lacks its relationship
- **THEN** the unsafe resistance field is rejected and the GM sees which name or relationship needs correction; the Item remains unchanged.

### Requirement: Generated resistance has a meaningful separate outcome

For a spell containing independent damage and an independent resistance, the generator SHALL keep damage and damage-type side effects separate from the resistance-bearing Pre-Effect. It SHALL propose `avoidTest` only with a supported effect or supported success/failure `resistanceOutcomes`. The existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) review SHALL retain explicit GM acceptance and SHALL name any manual remainder.

#### Scenario: Damage and branch effects

- **WHEN** a rule includes 4W6 Feuer, Nachbrennen, and a separate Wahrnehmung/Wachsamkeit 16 check with distinct success/failure consequences
- **THEN** the damage uses its own instant effect, Nachbrennen is supplied once by the configured Feuer damage type, and any supported branch effect appears under the resistance-bearing effect rather than on the damage card.

#### Scenario: Unsupported PA consequence

- **WHEN** a branch says `-4 PA` and no explicit supported target mapping exists
- **THEN** the generator SHALL NOT silently translate PA to VT or claim complete automation; the review identifies that branch as manual.

#### Scenario: Orphan resistance

- **WHEN** the model proposes a resistance test with no supported outcome
- **THEN** the validator rejects that automatic Pre-Effect and preserves existing Item data.
