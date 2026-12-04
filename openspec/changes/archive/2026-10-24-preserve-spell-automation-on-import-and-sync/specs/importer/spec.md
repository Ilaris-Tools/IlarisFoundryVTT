## MODIFIED Requirements

### Requirement: XML rule import

The system SHALL provide `XMLRuleImporter` for importing rule data (skills, talents, spells, liturgies, advantages, maneuvers, weapons) into compendium packs. For existing spells, liturgies, and invocations, the updater SHALL change only XML-owned rule fields using [Item.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) and SHALL preserve Foundry-authored automation configuration, embedded [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) documents, and a separate `Automatisierung:` description suffix.

#### Scenario: Rule data imported into compendiums

- **WHEN** the rule import is executed with source XML files
- **THEN** the importer SHALL create or update entries in the target compendium packs

#### Scenario: Converters transform XML to item data

- **WHEN** a rule XML element is processed
- **THEN** the appropriate converter (skill, talent, spell, liturgie, advantage, maneuver, weapon, armor, abgeleiteter-wert) SHALL transform the XML to Ilaris item format

#### Scenario: Refresh existing supernatural rule entry

- **WHEN** XML rule data refreshes an existing spell, liturgy, or invocation
- **THEN** XML-owned fields SHALL take the new XML values, while `preEffects`, `zone`, `spellModifications`, `spellModificationGroups`, `magicResistance`, `ballistic`, `requiresConcentration`, selected skill, `pw`, `gruppe`, and Active Effects SHALL retain their existing values

#### Scenario: Preserve beta documentation note

- **WHEN** an existing supernatural description ends in a separate `Automatisierung:` section and XML rule text changes
- **THEN** the new rule text SHALL be followed by the existing automation section exactly once
