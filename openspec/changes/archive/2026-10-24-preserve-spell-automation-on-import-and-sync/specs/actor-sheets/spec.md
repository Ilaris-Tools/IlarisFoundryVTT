## ADDED Requirements

### Requirement: Supernatural compendium synchronization

The actor sheet synchronization action SHALL compare and update compendium-owned rule and automation fields of embedded spells, liturgies, and invocations using [Actor.updateEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). It SHALL preserve actor-local selected skill, `pw`, and `gruppe` on existing embedded Items.

#### Scenario: Restore automation from compendium

- **WHEN** an embedded spell, liturgy, or invocation differs from its unique matching compendium Item in `preEffects`, `zone`, `spellModifications`, `spellModificationGroups`, `magicResistance`, `ballistic`, or `requiresConcentration`
- **THEN** the action SHALL update the changed compendium-owned fields, including empty arrays or null values, while keeping actor-local fields unchanged

#### Scenario: Structurally equal automation

- **WHEN** nested automation values in the actor and compendium Items have equal content but different object references
- **THEN** the action SHALL not report or write a spurious update

#### Scenario: Ambiguous source name

- **WHEN** multiple compendium Items have the same name and type and the actor Item has no usable recorded source
- **THEN** the action SHALL not select a source or update that actor Item silently

#### Scenario: Recorded compendium source

- **WHEN** the actor Item has a usable recorded source and another pack contains an Item with the same name
- **THEN** the action SHALL use the recorded source and update the actor Item no more than once
