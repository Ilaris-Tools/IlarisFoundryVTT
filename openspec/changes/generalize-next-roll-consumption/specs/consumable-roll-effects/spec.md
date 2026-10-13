## ADDED Requirements

### Requirement: A one-shot effect applies only to the next matching completed roll

The system SHALL support an Actor-owned or Item-transferred [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) with declarative roll-consumption metadata and semantic `ilarisModifiers`. The modifier SHALL enter the completed roll only when its configured roll kind and selectors match; the charge SHALL be spent after that roll is evaluated, regardless of success or failure. The system SHALL persist decrements or deletion through [Actor.updateEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) / [Actor.deleteEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) or [ActiveEffect.update](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) as appropriate.

#### Scenario: Unrelated and previewed rolls preserve the charge

- **WHEN** a one-charge Mirakel for Alchemie exists and the Actor previews a roll or completes an unrelated Fertigkeit roll
- **THEN** the +4 bonus SHALL not apply and the charge SHALL remain

#### Scenario: Failed matching roll still consumes the charge

- **WHEN** that Actor completes an Alchemie roll and fails it
- **THEN** the roll SHALL include the +4 bonus and the ActiveEffect SHALL be removed afterward

#### Scenario: Cancelled roll preserves the charge

- **WHEN** a roll is cancelled or a pre-roll hook prevents evaluation
- **THEN** no charge SHALL be spent

#### Scenario: Multiple components of one effect consume once

- **WHEN** more than one modifier component from the same one-shot ActiveEffect is selected for a completed roll
- **THEN** the effect SHALL spend exactly one charge

### Requirement: Mirakel and Aufpeitschender Klang use the common one-shot mechanism

Each of the 32 Mirakel [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources SHALL create a visible one-shot ActiveEffect granting +4 to its specified next skill, attribute, or MR roll. The two skill-choice Mirakel SHALL require a cast-time skill selection. Aufpeitschender Klang SHALL grant its configured bonus to the next explicitly physical skill activity or matching attack, then consume that same effect; a nonphysical skill roll SHALL leave it active.

#### Scenario: Fixed Mirakel skill

- **WHEN** Mirakel: Alchemie succeeds and the target Actor later rolls Alchemie
- **THEN** that roll SHALL receive +4 and consume the marker

#### Scenario: Chosen Mirakel skill

- **WHEN** Mirakel: Erste Fertigkeit nach Wahl succeeds with a selected skill
- **THEN** only that skill SHALL receive +4 on its next completed roll

#### Scenario: Aufpeitschender Klang across roll kinds

- **WHEN** the affected Actor first makes an unrelated nonphysical roll and then a melee attack
- **THEN** the unrelated roll SHALL leave the effect active and the attack SHALL receive the bonus and consume it

### Requirement: Existing charged attack effects retain their behavior

One-shot roll consumption SHALL coexist with the existing armed-attack handler. An ActiveEffect without the new metadata SHALL retain its established charge and damage semantics.

#### Scenario: Falkenauge misses

- **WHEN** Falkenauge's next matching ranged attack misses
- **THEN** its attack charge SHALL be spent exactly once and no bonus damage SHALL be added
