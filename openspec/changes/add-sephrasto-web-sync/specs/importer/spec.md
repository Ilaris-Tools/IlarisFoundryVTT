## ADDED Requirements

### Requirement: Manual XML sync available to owners

The actor directory SHALL offer the manual "Sync Character with XML" control on every `held` actor the user owns, without requiring `ACTOR_CREATE` or `FILES_UPLOAD` ([CONST.USER_PERMISSIONS](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html)), because the sync reads a local file and uploads nothing. Creating a character from XML SHALL require `ACTOR_CREATE`.

#### Scenario: Owning player syncs

- **WHEN** a player who owns a `held` actor and lacks `ACTOR_CREATE` and `FILES_UPLOAD` opens the actor directory
- **THEN** the sync control SHALL be shown for that actor and a confirmed sync SHALL update it

#### Scenario: Import requires actor creation

- **WHEN** a user lacks `ACTOR_CREATE`
- **THEN** the "Charakter aus XML importieren" entry SHALL NOT be offered

### Requirement: Sync preserves play state

Updating an existing [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) from character XML SHALL NOT change `system.gesundheit.wunden`, `system.gesundheit.erschoepfung`, `system.schips.schips_stern`, `system.abgeleitete.asp_stern`, `system.abgeleitete.kap_stern`, `system.abgeleitete.gup_stern` or the current GuP value.

#### Scenario: Wounds and current energy kept

- **WHEN** an actor with wounds, exhaustion and reduced current AsP, KaP and Schicksalspunkte is synced
- **THEN** all of these values SHALL be the same after the sync

#### Scenario: GuP maximum updated without resetting the current value

- **WHEN** the XML carries a GuP maximum and the actor's current GuP is below it
- **THEN** only the maximum SHALL be written and the current value SHALL stay

#### Scenario: Current GuP capped at a lowered maximum

- **WHEN** the XML's GuP maximum is lower than the actor's current GuP
- **THEN** the current value SHALL be set to the new maximum

### Requirement: Dialog-free import and sync cores

`XmlCharacterImporter` SHALL expose the creation of an actor from parsed character data and the application of parsed character data to an existing actor as functions that show no dialog, and the existing dialog flows SHALL call them.

#### Scenario: Batch caller shows no per-character dialog

- **WHEN** a caller applies character data to several actors through the cores
- **THEN** no confirmation dialog SHALL be shown by the importer

#### Scenario: Manual flows unchanged

- **WHEN** a user imports or syncs a single XML file through the existing dialogs
- **THEN** the confirmation dialogs SHALL appear as before and the result SHALL equal the core's result

### Requirement: Rule-set ordered compendium resolution

`XmlCharacterImporter.findItemInCompendium` SHALL accept an optional ordered list of packs that are searched before the packs configured in the world settings, using [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) index lookups.

#### Scenario: Character's rule set wins

- **WHEN** an item name exists in the character's rule-set pack and in an earlier configured pack
- **THEN** the item from the character's rule-set pack SHALL be used

#### Scenario: Fallback to configured packs

- **WHEN** the item is not in the given packs
- **THEN** the configured packs SHALL be searched as before

#### Scenario: No pack list given

- **WHEN** no pack list is passed
- **THEN** resolution SHALL behave exactly as before

### Requirement: Pre-Effekt inheritance for house-rule spells

When a `zauber`, `liturgie` or `anrufung` resolves to an item without `system.preEffects`, the importer SHALL copy the Pre-Effekte of the same-named item in the system packs onto the actor item, leaving all other data from the resolved item.

#### Scenario: House-rule spell without Pre-Effekte

- **WHEN** a spell resolves to a house-rule item without Pre-Effekte and the system pack has a same-named spell with Pre-Effekte
- **THEN** the actor item SHALL carry the system pack's Pre-Effekte and the house-rule item's text and values

#### Scenario: Own Pre-Effekte win

- **WHEN** the resolved house-rule item has its own Pre-Effekte
- **THEN** they SHALL be kept and nothing SHALL be inherited

#### Scenario: Inheritance reported

- **WHEN** Pre-Effekte were inherited during a sync
- **THEN** the result SHALL list the affected items

### Requirement: Safe rule compendium updates

`CompendiumUpdater` SHALL update existing rule items in place, SHALL delete only items it imported, and SHALL match packs by their exact expected names.

#### Scenario: Vorteil with script updated in place

- **WHEN** an existing Vorteil with `sephrastoScript` is updated from XML
- **THEN** its `_id`, `img`, `folder`, `flags` and `ownership` SHALL be unchanged and its script-derived effects SHALL be replaced

#### Scenario: Imported items flagged

- **WHEN** the updater creates or updates an item
- **THEN** the item SHALL carry `flags.ilaris.ruleImport`

#### Scenario: Only flagged items deleted

- **WHEN** a pack item is absent from the XML
- **THEN** it SHALL be deleted only if it carries `flags.ilaris.ruleImport`, and otherwise SHALL be reported as kept

#### Scenario: Maintained Pre-Effekte survive

- **WHEN** an existing rule item has `system.preEffects` and is updated from XML
- **THEN** its Pre-Effekte SHALL be unchanged

#### Scenario: Similar pack names not matched

- **WHEN** two rule sets have names where one is a substring of the other
- **THEN** an update of one SHALL NOT touch the other's packs
