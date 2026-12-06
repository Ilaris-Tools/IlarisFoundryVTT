## ADDED Requirements

### Requirement: Manual XML sync available to owners

The actor directory SHALL offer the manual "Sync Character with XML" control on every `held` actor the user owns, without requiring `ACTOR_CREATE` or `FILES_UPLOAD` ([CONST.USER_PERMISSIONS](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html)), because the sync reads a local file and uploads nothing. Creating a character from XML SHALL require `ACTOR_CREATE`.

#### Scenario: Owning player syncs

- **WHEN** a player who owns a `held` actor and lacks `ACTOR_CREATE` and `FILES_UPLOAD` opens the actor directory
- **THEN** the sync control SHALL be shown for that actor and a confirmed sync SHALL update it

#### Scenario: Import requires actor creation

- **WHEN** a user lacks `ACTOR_CREATE`
- **THEN** the "Import Charakter XML" button SHALL NOT be offered

#### Scenario: Import without upload permission

- **WHEN** a user holds `ACTOR_CREATE` but not `FILES_UPLOAD`
- **THEN** the "Import Charakter XML" button SHALL be offered

### Requirement: Sync preserves play state

Updating an existing [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) from character XML SHALL NOT change `system.gesundheit.wunden`, `system.gesundheit.erschoepfung` or `system.schips.schips_stern`. Bought and bound AsP, KaP and GuP SHALL be written to the `held` fields `system.abgeleitete.{asp,kap,gup}_zugekauft` and `g{asp,kap,gup}`. The current values `system.abgeleitete.asp_stern`, `kap_stern` and `gup_stern` SHALL only be lowered to a maximum that dropped below them. The maximum SHALL be the one the system derives for the actor after the sync (`system.abgeleitete.asp`, `kap`, `gup`): bought minus bound energy plus what the actor's Vorteile grant.

#### Scenario: Wounds and current energy kept

- **WHEN** an actor with wounds, exhaustion and reduced current AsP, KaP, GuP and Schicksalspunkte is synced
- **THEN** all of these values SHALL be the same after the sync

#### Scenario: Bought GuP imported

- **WHEN** the XML carries bought and bound GuP
- **THEN** they SHALL be written to `gup_zugekauft` and `ggup`, and the current GuP SHALL stay

#### Scenario: Current energy capped at a lowered maximum

- **WHEN** the maximum the system derives after the sync is lower than the actor's current value
- **THEN** the current value SHALL be set to that maximum

#### Scenario: Energy granted by a Vorteil

- **WHEN** an actor whose maximum comes partly from a Vorteil such as Zauberer or Geweiht is synced with a current value between bought energy and that maximum
- **THEN** the current value SHALL be unchanged

#### Scenario: New character starts with full energy

- **WHEN** a character is created from XML
- **THEN** each current energy SHALL equal the maximum the system derives for the new actor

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

`CompendiumUpdater` SHALL update existing rule items in place, SHALL delete only items it imported, SHALL match packs by their exact expected names, and SHALL create the pack of an entry type that a rule set did not have before.

#### Scenario: Vorteil with script updated in place

- **WHEN** an existing Vorteil with `sephrastoScript` is updated from XML
- **THEN** its `_id`, `img`, `folder`, `flags` and `ownership` SHALL be unchanged and its script-derived effects SHALL be replaced

#### Scenario: Script removed from a Vorteil

- **WHEN** an existing Vorteil carries an effect generated from its script and the XML holds it without a script
- **THEN** that effect SHALL be removed and effects added by hand SHALL be unchanged

#### Scenario: New entry type

- **WHEN** an update holds entries of a type for which the rule set has no pack yet
- **THEN** the pack SHALL be created beside the existing ones, placed in their compendium folder, filled with the entries, and reported; a pack that cannot be created SHALL be reported as an error of type `pack`

#### Scenario: Entry not accepted by Foundry

- **WHEN** Foundry does not create an entry of a rule import and returns without it
- **THEN** the entry SHALL be reported as an error of type `item` and SHALL NOT be reported as created

#### Scenario: Entry name trimmed by Foundry

- **WHEN** a rule entry's name begins or ends with white space and Foundry stores it trimmed
- **THEN** the entry SHALL count as created

#### Scenario: Rule set without entries

- **WHEN** a rule file holds no entry
- **THEN** neither a compendium folder nor a pack SHALL be created

#### Scenario: Pack ids reported

- **WHEN** `XMLRuleImporter.updateAndSyncPacks` finishes
- **THEN** its result SHALL name the collection id of each of the rule set's packs by pack key, and a caller SHALL be able to suppress its notifications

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

### Requirement: One manoeuvre per name in the attack dialogs

The attack dialog and the Angriff sheet SHALL list a manoeuvre once when several of the packs in `manoeverPacks` hold a manoeuvre of that name, and SHALL use the entry from the pack that is configured last.

#### Scenario: House-rule manoeuvre replaces the system's

- **WHEN** `manoeverPacks` lists the system pack and then a house-rule pack, and both hold "Sturmangriff"
- **THEN** the dialogs SHALL list "Sturmangriff" once, with the entry of the house-rule pack

### Requirement: Manoeuvres of the character's own rule set

For a `held` actor that a group import linked to a rule set, the attack dialog and the Angriff sheet SHALL leave out the configured manoeuvre packs that the rule-set registry assigns to another rule set. Packs that the registry assigns to no rule set SHALL apply to every actor. An actor without a rule set of its own (not linked, linked by an individual XML link, a creature) SHALL be offered every configured pack.

#### Scenario: Two rule sets change the same manoeuvre

- **WHEN** a world holds the rule sets A and B, both with a manoeuvre "Hammerschlag", and a character is linked to rule set A
- **THEN** the dialogs SHALL list "Hammerschlag" once for that character, with the entry of rule set A, whatever the order of the packs in `manoeverPacks`

#### Scenario: Character on the base rules

- **WHEN** a character is linked by a group import and its rule set is the base rules
- **THEN** the dialogs SHALL offer it no manoeuvre from the packs of a synchronised house-rule set

#### Scenario: Actor without a rule set

- **WHEN** an actor is not linked by a group import, or is a creature
- **THEN** the dialogs SHALL read every pack in `manoeverPacks`, one entry per name, from the pack configured last
