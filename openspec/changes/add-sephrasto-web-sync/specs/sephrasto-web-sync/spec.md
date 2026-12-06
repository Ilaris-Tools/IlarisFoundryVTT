## ADDED Requirements

### Requirement: Manifest transport and validation

The system SHALL fetch the sync-link manifest with the browser `fetch` API, send the stored ETag as `If-None-Match`, and validate the manifest before any world data is written. A pasted link that is the sync link itself (`…/sammlungs-link/{token}` or `…/gruppen-link/{token}`) SHALL be completed to its manifest address, and the older `gruppen-link` form SHALL be read as the `sammlungs-link` address of the same group. It SHALL accept only `schema_version` 5, SHALL require every character's `regelwerk` to resolve to an entry of `regelwerke` or to the base rules (`ref: null`), and SHALL list entries of a kind other than `charakter` and `kreatur` as unsupported. Entry ids and rule-set `ref`s SHALL be UUIDs, change markers and ETags SHALL be text or absent, and every address in the manifest SHALL have the origin of the manifest address; a manifest that breaks one of these SHALL be rejected before any write. The time limit of a request SHALL cover its body.

#### Scenario: Unchanged manifest

- **WHEN** the server answers the manifest request with 304
- **THEN** the system SHALL report "Alles aktuell", SHALL NOT write any world data, and SHALL offer to show the group anyway

#### Scenario: Manual sync forces a full check

- **WHEN** a group-linked actor's change marker was cleared by a manual XML sync
- **THEN** the next group update SHALL request the manifest without `If-None-Match`

#### Scenario: File address on another server

- **WHEN** a manifest names a character, creature, image or rule file on an origin other than the one the manifest was fetched from
- **THEN** the system SHALL reject the manifest as invalid and SHALL NOT request that address

#### Scenario: Body that stops arriving

- **WHEN** a response's headers arrive but its body does not complete within the request time limit
- **THEN** the request SHALL end with the same message as an unreachable server

#### Scenario: Not modified without a condition

- **WHEN** the server answers 304 to a request that carried no `If-None-Match`
- **THEN** the system SHALL report an error of the server instead of treating the answer as a manifest

#### Scenario: Unsupported schema version

- **WHEN** the manifest's `schema_version` is not 5
- **THEN** the system SHALL abort before any write with a message asking to update the system or the link

#### Scenario: Invalid or revoked link

- **WHEN** the server answers 404
- **THEN** the system SHALL report "Link ungültig oder widerrufen" and SHALL NOT write any world data

#### Scenario: Rate limit

- **WHEN** the server answers 429 with a `Retry-After` header
- **THEN** the system SHALL report the waiting time from that header

#### Scenario: Network or CORS failure

- **WHEN** the request fails without an HTTP status
- **THEN** the system SHALL report that the link must be the manifest address of a sephrasto.de sync link

#### Scenario: Creature entries

- **WHEN** the manifest contains an entry with `art: "kreatur"` and a `json_url`
- **THEN** the entry SHALL be offered for import as a creature, without a rule set

#### Scenario: Entries of an unknown kind

- **WHEN** the manifest contains an entry whose `art` is neither `charakter` nor `kreatur`, or a creature without `json_url`
- **THEN** the system SHALL list it as not supported in dialogs and summaries and SHALL NOT create or update an actor for it

### Requirement: Group import

The system SHALL offer game masters a "Gruppe von sephrasto.de" button in the actor-directory header, next to the existing XML import button, rendered through [ActorDirectory](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.tabs.ActorDirectory.html). The import SHALL process rule sets first, then pack settings, then characters, and SHALL end with exactly one summary dialog.

#### Scenario: Entry visible to game masters only

- **WHEN** a user for whom `game.user.isGM` is false opens the actor directory
- **THEN** the group import button SHALL NOT be offered

#### Scenario: ZIP form of the link pasted

- **WHEN** the ZIP address of a sync link is pasted
- **THEN** the system SHALL request the manifest below that address and SHALL NOT request the ZIP file, at the import and at every later update

#### Scenario: Select all or none

- **WHEN** the group dialog lists entries that can be selected
- **THEN** one box above the list SHALL select every entry, or none when all were selected, SHALL show a mixed state when only some are selected, and a counter SHALL say how many of the entries are selected

#### Scenario: Select all leaves a match by name alone

- **WHEN** the group dialog lists an entry as "verknüpfen?" (an existing actor matched by name) and the game master uses "Alle auswählen"
- **THEN** that entry SHALL stay as it is; it SHALL only be ticked by hand, and "none" SHALL untick it

#### Scenario: Enter in a dialog

- **WHEN** the user presses Enter in a text field of a sync dialog
- **THEN** the dialog SHALL act as if its confirming button was pressed and SHALL NOT be cancelled; Enter on a tick box SHALL neither confirm nor close the dialog

#### Scenario: Names shown as text

- **WHEN** a notification, dialog or summary of the sync shows a name that comes from sephrasto.de or from another user
- **THEN** the name SHALL be shown as written, and markup inside it (an image, a link, a style) SHALL NOT be rendered

#### Scenario: Collection longer than the window

- **WHEN** the group dialog lists more entries than fit into the browser window
- **THEN** the dialog SHALL stay inside the window, its content SHALL scroll, and its buttons SHALL stay visible without scrolling

#### Scenario: Group already imported

- **WHEN** a game master pastes the link of a group whose root folder already exists
- **THEN** no second folder SHALL be created and the group update SHALL open instead

#### Scenario: Manifest preview before import

- **WHEN** a game master pastes a link into the import dialog
- **THEN** the dialog SHALL fetch and validate the manifest and show group name, number of characters and rule sets before the import action becomes available

#### Scenario: Link visibility notice

- **WHEN** the import dialog is shown
- **THEN** it SHALL state that the link is stored in the world, is visible to all players of the world, grants read-only access to the group and can be revoked on sephrasto.de

#### Scenario: Characters imported into a linked folder tree

- **WHEN** the import is confirmed
- **THEN** the system SHALL create a root [Folder](https://foundryvtt.com/api/v14/classes/foundry.documents.Folder.html) carrying the link data, create one `held` [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) per character entry in the folder given by its `ordner`, and stamp each actor with its character id, `aktualisiert_am`, rule-set identity and image ETags

#### Scenario: Partial failure

- **WHEN** a step fails after the manifest was validated
- **THEN** the summary SHALL list what was completed and what was not, the manifest ETag SHALL NOT be stored, and a repeated run SHALL match existing actors by character id instead of creating duplicates

#### Scenario: Group pasted under a regenerated link

- **WHEN** a pasted link is not stored on any folder, and a linked group folder whose link is on the same server carries the manifest's group name and holds an actor linked to one of the manifest's entries
- **THEN** the system SHALL treat the manifest as that group, SHALL say so in the dialog, SHALL create no second folder and no second actor for a linked entry, and after confirmation SHALL store the new manifest address on the folder and on every actor linked to the old one before it fetches anything else

#### Scenario: Same group name on another server

- **WHEN** a pasted link on another server serves a manifest with the group name and a character id of an imported group
- **THEN** the system SHALL NOT treat it as that group and SHALL leave the folder and its actors on their link

#### Scenario: Group folder deleted

- **WHEN** a link is pasted whose folder was deleted while actors still carry the link
- **THEN** those actors SHALL be matched by character id and SHALL NOT be created again

### Requirement: Rule sets as world compendiums

The system SHALL import each house-rule set referenced by the manifest (`ref` not null) into world compendiums through `XMLRuleImporter.updateAndSyncPacks`, once per `(ref, version)`, and SHALL record imported rule sets in the hidden world setting `sephrastoRegelwerke` registered through [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html). For a house-rule set it SHALL import the file named by `hausregeln_url`, which holds only what the house rules add or change, and SHALL fall back to the complete database at `url` only when the manifest names no such file. Everything the house rules leave alone SHALL keep resolving from the system's compendiums.

#### Scenario: Mixed versions of one rule set

- **WHEN** a manifest lists several versions of the same `ref`
- **THEN** the system SHALL import only the highest version, because the world keeps one set of compendiums per rule set

#### Scenario: Stable compendiums across renames

- **WHEN** a recorded rule set is imported again under a changed name
- **THEN** the system SHALL update the compendiums of its first import instead of creating new ones

#### Scenario: Pack settings written before the rule set is recorded

- **WHEN** a pack setting cannot be written while a rule set is imported
- **THEN** the rule set SHALL be reported as failed and not be recorded with its version, and the next run SHALL import it again and wire its packs

#### Scenario: House-rule manoeuvre keeps the system's automation

- **WHEN** the house rules change a manoeuvre's text but keep the probe of the same-named system manoeuvre
- **THEN** its entry in the rule set's manoeuvre pack SHALL get the system entry's input, modifications and Pre-Effekte; with a probe of its own it SHALL get what its probe says, also when a later version changes the probe, unless a game master edited the entry's automation in Foundry

#### Scenario: Sephrasto categories

- **WHEN** a house-rule Vorteil has Sephrasto category 8 (Dämonische Traditionen) or 9 (Tiergeister), or a rule has category 6 (Dämonische Modifikationen)
- **THEN** it SHALL be stored in the system's group for that kind (9, 8, and the invocation group 4)

#### Scenario: Entries Foundry does not take over

- **WHEN** a house-rule file holds settings, free skills, species, removed entries or rules and talents of other categories
- **THEN** the summary SHALL name them by kind; an entry removed and written again in the same file SHALL count as changed, not removed

#### Scenario: Known rule-set version skipped

- **WHEN** a rule set's `(ref, version)` equals the recorded one
- **THEN** the system SHALL NOT fetch or import it again

#### Scenario: Only the house rules fetched

- **WHEN** a house-rule set with a `hausregeln_url` is imported
- **THEN** the system SHALL request that address and SHALL NOT request the complete database

#### Scenario: Older version in another group

- **WHEN** a manifest asks for a version of a rule set that is lower than the recorded one
- **THEN** the system SHALL keep the recorded version and SHALL NOT import the older one, also when the recorded rule set counts as incomplete

#### Scenario: Compendium could not be created

- **WHEN** the rule import reports a compendium that could not be created or written
- **THEN** the rule set SHALL NOT be recorded as imported, the summary SHALL name the compendium, and the characters of that rule set SHALL wait for the next run

#### Scenario: Failed first import repeated

- **WHEN** the first import of a rule set failed or was cut off after it created compendiums, and the rule set is imported again
- **THEN** the import SHALL use the same compendium name as the first attempt and SHALL NOT create a second set of compendiums

#### Scenario: Two rule sets of one name, the first import failed

- **WHEN** a manifest names two rule sets with the same name and the import of the first fails before a compendium exists
- **THEN** the second rule set SHALL be imported under a name of its own in the same run, and the two SHALL NOT share compendiums after the first is imported later

#### Scenario: Newer version in the world is incomplete

- **WHEN** a manifest asks for a lower version of a rule set than the recorded one and the recorded one counts as incomplete
- **THEN** the group dialog SHALL say that the recorded version is incomplete and that a group with that version imports it again

#### Scenario: Single entries failed

- **WHEN** the rule import reports entries that could not be written while its compendiums exist
- **THEN** the rule set SHALL be recorded as incomplete, the summary SHALL name the entries, its characters SHALL be synchronised, and the next group update SHALL request the manifest without `If-None-Match` and import the rule set again

#### Scenario: Compendium deleted

- **WHEN** a recorded compendium of a rule set no longer exists in the world
- **THEN** the rule set SHALL count as incomplete and SHALL be imported again by the next group update

#### Scenario: Name used by a manual rule import

- **WHEN** a rule set is imported for the first time and world compendiums of a manual rule import already carry the names its compendiums would get
- **THEN** the rule set SHALL get compendiums of its own under a name with a suffix from its `ref`

#### Scenario: Pack settings wired without duplicates

- **WHEN** a rule set was imported for the first time
- **THEN** its pack ids SHALL be present exactly once in `fertigkeitenPacks`, `talentePacks`, `vorteilePacks`, `waffenPacks`, `manoeverPacks` and `waffeneigenschaftenPacks`

#### Scenario: Deselected pack stays deselected

- **WHEN** a game master removed a rule set's pack from a pack setting and the rule set is imported again
- **THEN** that pack SHALL NOT be added again, and only a pack that is new to the rule set SHALL be added

#### Scenario: Derived-value packs untouched

- **WHEN** a rule set was imported
- **THEN** `abgeleiteteWertePacks` SHALL be unchanged and the summary SHALL say that derived values still follow the world's configuration

#### Scenario: Base rules never imported

- **WHEN** a manifest names the base rules (`ref: null`)
- **THEN** the system SHALL NOT request their rule file, SHALL NOT create a compendium for them and SHALL NOT offer to; a character on the base rules SHALL resolve its items in the configured compendiums only, whatever base-rule compendiums the world holds

#### Scenario: Version bump re-syncs dependent characters

- **WHEN** a group update imports a newer version of a rule set
- **THEN** every linked actor of the folder on that `ref` with an older recorded version SHALL be offered for update even if its `aktualisiert_am` is unchanged

### Requirement: Group update with change detection

The system SHALL offer game masters "Von sephrasto.de aktualisieren" on the linked root folder, as a header control and as a context-menu entry added through the [get{Document}ContextOptions](https://foundryvtt.com/api/v14/functions/hookEvents.getDocumentContextOptions.html) hook family. It SHALL compute a status per character and rule set from the manifest and the stored flags and show them in one dialog before writing.

#### Scenario: Status per character

- **WHEN** the update dialog opens
- **THEN** each character SHALL be shown as neu, aktualisiert, unverändert, verknüpfen?, nicht mehr in der Gruppe, or nicht unterstützt, with changed and new characters preselected; creatures SHALL be rows of the same table, marked as Kreatur

#### Scenario: Changed character detected

- **WHEN** a character's `aktualisiert_am`, `regelwerk.version`, `portrait_etag`, `token_etag` or `ordner` differs from the linked actor's flags
- **THEN** its status SHALL be aktualisiert

#### Scenario: Character only moved to another folder

- **WHEN** a member was moved to another folder of its collection, which leaves its `aktualisiert_am` unchanged
- **THEN** the update dialog SHALL list it as aktualisiert with the reason "Ordner geändert" and preselect it

#### Scenario: Same-named unlinked actor

- **WHEN** no actor carries a character's id but an actor of the same name and kind (`held` for a character, `kreatur` for a creature) exists in the folder tree
- **THEN** the dialog SHALL offer to link and update that actor instead of creating a new one

#### Scenario: Manual XML sync marks a group character as changed

- **WHEN** a group-linked actor is synced manually from an XML file
- **THEN** its stored `aktualisiert_am` marker SHALL be cleared, so the next group update lists it as aktualisiert

#### Scenario: Removed character

- **WHEN** a linked actor's character id is absent from the manifest
- **THEN** the actor SHALL be reported as no longer in the group and SHALL NOT be deleted

#### Scenario: Marks of a removed actor

- **WHEN** a group run that left nothing to do found an actor whose character is absent from the manifest, and that actor carries a cleared change marker or a waiting mark
- **THEN** the next group update SHALL still send the stored manifest ETag, because no run can do anything for that actor

#### Scenario: Only selected characters written

- **WHEN** the update is confirmed
- **THEN** only the selected characters SHALL be created or updated, and the folder's manifest ETag SHALL be stored only when the run had no failure and a comparison after the run shows no entry that is new, waits to be linked or is changed

#### Scenario: Entry left out

- **WHEN** a run leaves a new or changed entry unselected, or leaves a changed character without "Werte und Fähigkeiten" or a changed image without "Portrait und Token"
- **THEN** the manifest ETag SHALL NOT be stored, so the next update lists the entry instead of reporting "Alles aktuell"

#### Scenario: Equipment or notes switched off

- **WHEN** a changed character is updated with "Werte und Fähigkeiten" while "Ausrüstung" or "Notizen" is switched off
- **THEN** the character SHALL count as up to date and the manifest ETag MAY be stored: a game master who keeps equipment or notes in Foundry is not asked again on every update

#### Scenario: Duplicated actor

- **WHEN** two actors carry the link of the same character
- **THEN** the dialog SHALL list each of them in a row of its own

### Requirement: Selectable update parts

Every update SHALL let the user choose which parts are applied: "Werte und Fähigkeiten" (attributes, bought energy, rule-derived items and Eigenheiten, as the manual XML sync), "Ausrüstung", "Notizen" and "Portrait und Token". "Werte und Fähigkeiten" and "Portrait und Token" SHALL be preselected by default. The group update SHALL remember the choice on the root folder as the default of the group. A newly created character SHALL always be created completely, with its images, whatever parts are selected.

#### Scenario: Notes part

- **WHEN** "Notizen" is selected and the XML carries notes
- **THEN** `system.notes` SHALL be replaced by them, and an XML without notes SHALL leave the actor's notes unchanged

#### Scenario: Change markers follow the values

- **WHEN** an update of an actor that follows the default of its group runs without "Werte und Fähigkeiten"
- **THEN** the actor's stored `aktualisiert_am` and rule-set identity SHALL stay as they were, so the character remains listed as changed

#### Scenario: Unselected parts unchanged

- **WHEN** a part is not selected
- **THEN** no data belonging to that part SHALL change on the actor

#### Scenario: Equipment part

- **WHEN** "Ausrüstung" is selected
- **THEN** weapons and armour from the XML SHALL be synced, and items of type `gegenstand` SHALL be left unchanged

#### Scenario: Choice remembered

- **WHEN** a group update dialog opens again for the same root folder
- **THEN** the previously confirmed part selection SHALL be preselected

### Requirement: Selection per character

A group-linked actor SHALL be able to carry its own selection of parts, stored on the actor. An actor with a selection of its own SHALL be updated with that selection by every update, whoever runs it; an actor without one SHALL follow the default of its group. Any user for whom [Actor#testUserPermission](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) grants OWNER SHALL be able to set or remove the selection of that actor; the default of the group SHALL be set by a game master only.

#### Scenario: Owner remembers a selection

- **WHEN** an owner confirms the update of a group-linked actor with "Für diesen Charakter merken" ticked
- **THEN** the chosen parts SHALL be stored on the actor and SHALL be preselected, with the box ticked, the next time the dialog opens

#### Scenario: Owner dialog without a selection

- **WHEN** the update dialog of a group-linked actor without a selection of its own opens
- **THEN** the parts of the default of its group SHALL be preselected and "Für diesen Charakter merken" SHALL NOT be ticked

#### Scenario: Selection no longer remembered

- **WHEN** an owner confirms the update with "Für diesen Charakter merken" not ticked
- **THEN** the run SHALL apply the parts chosen in the dialog, and a stored selection SHALL be removed, so the actor follows the default of its group again

#### Scenario: Group default of a game master without the upload permission

- **WHEN** a game master who lacks `FILES_UPLOAD` runs a group import or update
- **THEN** "Portrait und Token" and its forced option SHALL stay in the stored default of the group as they were, whatever the locked boxes submit

#### Scenario: Image part of an owner without the upload permission

- **WHEN** an owner who lacks `FILES_UPLOAD` remembers a selection
- **THEN** the image part of the stored selection SHALL stay as it was for that actor (its own selection, otherwise the default of the group), so a game master's update still brings the images

#### Scenario: Group update follows the actor's selection

- **WHEN** a game master updates a group and a selected actor carries a selection of its own
- **THEN** that actor SHALL be updated with its own parts and every other selected actor with the parts chosen in the group dialog

#### Scenario: Selection shown per row

- **WHEN** the group update dialog lists an actor that is linked already
- **THEN** its row SHALL show a control that tells whether the actor follows the default of the group or a selection of its own, with the parts of that selection as a tooltip, and the part boxes of the dialog SHALL be labelled as the default of the group

#### Scenario: Game master changes a selection in the group dialog

- **WHEN** a game master activates the control of a row and saves the dialog it opens
- **THEN** the selection SHALL be stored on that actor, or removed when "Eigene Auswahl" is not ticked, without any request to sephrasto.de, and the row SHALL show the new state while the ticks of the other rows stay as they were. The changed row SHALL keep the tick the game master gave it unless its status changed, and the keyboard focus SHALL return to its control

#### Scenario: Row of an actor that was deleted meanwhile

- **WHEN** a game master activates the control of a row whose actor was deleted while the dialog was open
- **THEN** a warning SHALL say so and the list SHALL be built again

#### Scenario: Applied selection counts as up to date

- **WHEN** an update applied an actor's own selection and that selection leaves out "Werte und Fähigkeiten"
- **THEN** the actor's stored `aktualisiert_am` and rule-set identity SHALL be set to the manifest's, so the actor is not listed as changed again until the character changes on sephrasto.de

#### Scenario: Image change outside the selection

- **WHEN** an actor's own selection leaves out "Portrait und Token" and an image of its character changes on sephrasto.de
- **THEN** the actor SHALL NOT be listed as changed for that image, and the image's stored ETag SHALL stay as it was

#### Scenario: Widened selection waits for a run

- **WHEN** a selection is stored or removed without an update and the actor's parts now include a part they did not include before
- **THEN** the actor SHALL be marked as waiting, the next group update SHALL request the manifest unconditionally and list the actor as changed with "Auswahl geändert", and a run that brings everything the actor's parts now cover SHALL clear the mark

#### Scenario: Owner update leaves a rest of the selection

- **WHEN** an owner's update stores or removes a selection so that the actor's parts include a part they did not include before, or runs on an actor that is marked as waiting, and that run does not bring everything the actor's parts now cover (a part left unticked in the dialog, an image the owner may not upload, an upload that failed)
- **THEN** the actor SHALL be marked as waiting afterwards, so the next group update lists it

#### Scenario: Group run that cannot bring a waiting image

- **WHEN** an actor is marked as waiting for an image its parts cover, and a group run does not bring it (the upload fails, or the game master may not upload)
- **THEN** the actor SHALL stay marked, and the next group update SHALL list it again

#### Scenario: Creature parts

- **WHEN** a creature's selection or the group default changes "Ausrüstung" or "Notizen"
- **THEN** the creature SHALL NOT be marked as waiting for them, because a creature has neither

#### Scenario: Image outside the selection needs no permission

- **WHEN** an owner who lacks `FILES_UPLOAD` updates an actor whose parts leave out "Portrait und Token" and an image of the character changed
- **THEN** the summary SHALL NOT mention the upload permission and the actor SHALL NOT be marked as waiting for that image

#### Scenario: Creature selection

- **WHEN** the selection of a creature is shown or set
- **THEN** only "Werte und Fähigkeiten" and "Portrait und Token" SHALL be offered

#### Scenario: Selection under an individual link

- **WHEN** an owner remembers a selection for an individually linked actor
- **THEN** the three parts of the individual update SHALL be stored on the actor and preselected the next time; without a stored selection "Werte und Fähigkeiten" alone SHALL be preselected

### Requirement: Owner-level character update

The system SHALL offer "Von sephrasto.de aktualisieren" on every linked `held` actor to users for whom [Actor#testUserPermission](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) grants OWNER, without requiring `ACTOR_CREATE` or `FILES_UPLOAD` ([CONST.USER_PERMISSIONS](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html)). The update SHALL run entirely in the acting user's client and SHALL NOT ask another user's client to perform any write.

#### Scenario: Owner without further permissions updates values

- **WHEN** a player who owns a linked actor and holds neither `ACTOR_CREATE` nor `FILES_UPLOAD` confirms the update with "Werte und Fähigkeiten" selected
- **THEN** the actor's XML-derived data SHALL be updated from the character's `xml_url`

#### Scenario: Non-owner

- **WHEN** a user does not own a linked actor
- **THEN** the action SHALL NOT be offered for that actor

#### Scenario: Missing upload permission

- **WHEN** the acting user lacks `FILES_UPLOAD`
- **THEN** the "Portrait und Token" part SHALL be disabled with a hint, no image SHALL be fetched or uploaded, and if an image changed the summary SHALL say "Dir fehlt die Berechtigung, Bilder hochzuladen. Bitte deine SL, sie zu erteilen oder die Gruppe zu aktualisieren." The actor's stored image ETag SHALL stay unchanged, so the next group update still lists the image as changed

#### Scenario: Rule-set version not present in the world

- **WHEN** the actor is group-linked and `sephrastoRegelwerke` records no version or a lower version of the character's house-rule `ref`
- **THEN** the update SHALL stop before any write and tell the user that the group has to be updated by the game master first

#### Scenario: Unreadable rule pack

- **WHEN** a pack in the character's resolution order is not readable by the acting user per [CompendiumCollection#testUserPermission](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html)
- **THEN** the update SHALL stop before any write and name the pack

#### Scenario: Rule pack missing

- **WHEN** a pack in the character's resolution order no longer exists
- **THEN** the update SHALL stop before any write and tell the user that the group has to be updated by the game master

#### Scenario: Group link without a group folder

- **WHEN** a group-linked actor's manifest address is not stored on any linked group folder of the world
- **THEN** the update SHALL stop before any request, because an owner can write an actor's flags but not a folder's

#### Scenario: Character removed from the group

- **WHEN** the actor's character id is absent from the manifest
- **THEN** the update SHALL stop with "Dieser Charakter ist nicht mehr Teil der Gruppe."

### Requirement: Individual XML link for an existing actor

The system SHALL let every owner of an unlinked `held` [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) link it to a sephrasto.de XML download link through "Mit sephrasto.de verknüpfen", without requiring `ACTOR_CREATE`, and SHALL let the owner remove that link again. Updating such an actor SHALL fetch the XML from the stored link and apply it exactly like the manual XML sync.

#### Scenario: XML link accepted

- **WHEN** an owner pastes a link whose response is XML that parses as a character
- **THEN** confirming SHALL store the link on the actor and open the update dialog

#### Scenario: PDF link rejected

- **WHEN** the pasted link answers with a PDF or with content that does not parse as a character
- **THEN** nothing SHALL be stored and the dialog SHALL ask for an XML download link

#### Scenario: No actor created

- **WHEN** a user who lacks `ACTOR_CREATE` links an actor they own
- **THEN** the link SHALL be stored and no actor SHALL be created

#### Scenario: Not offered on linked or foreign actors

- **WHEN** an actor is group-linked or already individually linked, or the user does not own it
- **THEN** "Mit sephrasto.de verknüpfen" SHALL NOT be offered for it

#### Scenario: Update equals the manual XML sync

- **WHEN** an individually linked actor is updated
- **THEN** the result SHALL equal a manual XML sync of the same XML with the same selected parts, and the summary SHALL list items that were not found in the world's configured packs

#### Scenario: No images, rule sets or settings

- **WHEN** an individually linked actor is updated by any user
- **THEN** no image SHALL be fetched or uploaded, no compendium SHALL be created or updated, and `sephrastoRegelwerke` and the pack settings SHALL be unchanged

#### Scenario: Link visibility notice on the actor link

- **WHEN** the link dialog is shown
- **THEN** it SHALL state that the address is stored on the actor and is visible to everyone in the world

#### Scenario: Adopted by a later group sync

- **WHEN** a group import or update finds a manifest character with the same name as an individually linked actor anywhere in the world
- **THEN** the dialog SHALL offer to link that actor to the group instead of creating a new one, and adopting it SHALL replace the individual link with the group link and place the actor in the group's folder

#### Scenario: Link removed

- **WHEN** the owner chooses "Verknüpfung lösen" on an individually linked actor
- **THEN** the sync flag SHALL be cleared and the actor's other data SHALL be unchanged

#### Scenario: Group link removed by a game master

- **WHEN** a user who is not a game master opens the actions of a group-linked actor
- **THEN** "Verknüpfung lösen" SHALL NOT be offered, and it SHALL be offered to a game master

### Requirement: Creature import and update

The system SHALL import a creature of a group as a `kreatur` actor from its `sephrasto-kreaturen` file and update it on later runs. A creature SHALL be linked, placed in folders, matched by id and given images like a character. The file SHALL be validated before an actor is written. Rule references SHALL be resolved from the shipped table of creature traits and from the world's compendiums; a reference that cannot be resolved SHALL still be imported by name and SHALL be reported.

#### Scenario: Creature created

- **WHEN** a game master imports a group that contains a creature
- **THEN** a `kreatur` actor SHALL be created in the creature's folder with its description, creature type, attribute probe values, combat values, movement, energies, attacks, traits, free talents and text sections, linked to the group by the creature's id

#### Scenario: Invalid creature file

- **WHEN** the file is not `sephrasto-kreaturen` version 1 with one creature of `schema_version` 1
- **THEN** no actor SHALL be created or changed for that entry, the summary SHALL name the creature with the reason, and the other entries SHALL still be processed

#### Scenario: Trait with parameters

- **WHEN** a creature has the trait `ilaris:resistenz` with `stufe` 2 and `schadensquelle` "Feuer"
- **THEN** the actor SHALL get an `eigenschaft` item named "Resistenz II (Feuer)" with the rule text of the trait

#### Scenario: Unresolved reference

- **WHEN** a trait key is not in the shipped table, or a Vorteil is not in the world's Vorteil packs
- **THEN** an item SHALL be created under the name from the file or the key, without text, and the summary SHALL list it for that creature

#### Scenario: Supernatural skill with spells

- **WHEN** a creature lists the skill "Dämonisch (Fesselranken)" with the value 16 and the packs know the übernatürliche Fertigkeit "Dämonisch"
- **THEN** the actor SHALL get a non-profane free talent "Dämonisch" with the probe value 16 and a spell item "Fesselranken" bound to that skill, so that the sheet shows the spell with the skill's probe value

#### Scenario: Order of imported items

- **WHEN** a creature is created or updated
- **THEN** its attacks, traits, talents and text sections SHALL appear on the sheet in the order of the file

#### Scenario: Vorteile without scripts

- **WHEN** a creature references a Vorteil that the packs know
- **THEN** the item SHALL carry the name, text, group and prerequisite of the pack entry and SHALL NOT carry its script or effects

#### Scenario: Creature updated

- **WHEN** a linked creature's `aktualisiert_am` differs from the stored value and the game master updates it
- **THEN** the mapped fields and the items created by the import SHALL be replaced from the file, and wounds, exhaustion, current energy and items added in Foundry SHALL be unchanged

#### Scenario: Default image by creature type

- **WHEN** a creature without portrait and token is created
- **THEN** its image and token SHALL be the system icon of its creature type, and that icon SHALL count as "no image yet" for later image updates

#### Scenario: Owner updates a creature

- **WHEN** a user owns a linked creature and runs the owner update
- **THEN** the creature SHALL be updated from its file under the same conditions as a linked character, without a rule-set check

#### Scenario: Adoption by name respects the kind

- **WHEN** an unlinked `held` actor in the group's folders has the name of a creature in the manifest
- **THEN** it SHALL NOT be offered as "verknüpfen?" for that creature

#### Scenario: Trait without a name

- **WHEN** a creature file holds a trait or attack property with neither name nor key
- **THEN** the item SHALL be named "Unbenannte Eigenschaft" and the creature SHALL be created

#### Scenario: Spell list with unknown entries

- **WHEN** a supernatural skill lists entries that no compendium knows
- **THEN** no spell item SHALL be created for them, the skill's text SHALL name them, and the summary SHALL report them

#### Scenario: Items replaced without a gap

- **WHEN** a creature is updated
- **THEN** the new items SHALL be created before the items of the earlier import are deleted

#### Scenario: Character file for a creature actor

- **WHEN** a manifest entry of kind `charakter` is matched to a linked actor of type `kreatur`
- **THEN** the system SHALL report an error for that entry and SHALL NOT write to the actor

### Requirement: Folder mirroring

The system SHALL mirror each character's `ordner` path as a folder chain below the root folder, within [CONST.FOLDER_MAX_DEPTH](https://foundryvtt.com/api/v14/variables/CONST.FOLDER_MAX_DEPTH.html).

#### Scenario: Path too deep

- **WHEN** a path needs more levels than remain below the root folder
- **THEN** the remaining segments SHALL be joined with " / " into the deepest allowed folder and the summary SHALL name the affected path

#### Scenario: Actor moved by the sync

- **WHEN** a character's `ordner` changed and the actor still sits in the folder the sync last placed it in
- **THEN** the actor SHALL be moved to the new folder

#### Scenario: Actor moved by hand

- **WHEN** a character's `ordner` changed and the actor sits in a different folder than the sync last placed it in
- **THEN** the actor SHALL stay where it is and the summary SHALL mention the skipped move

#### Scenario: Nothing deleted

- **WHEN** a folder of the tree no longer contains linked actors
- **THEN** the folder SHALL NOT be deleted

### Requirement: Portrait and token images

The system SHALL upload changed images with [FilePicker.upload](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html) to a stable per-character path under the world's `sephrasto` directory and set the actor's `img` and `prototypeToken.texture.src`.

#### Scenario: Image updated

- **WHEN** the manifest names an image and the actor's current image is empty or a placeholder (Foundry's `icons/svg/mystery-man.svg` or a creature-type icon of the system, which new actors get), or it is the sync's own upload and the image's ETag differs from the actor's flag
- **THEN** the image SHALL be uploaded, the actor's image fields SHALL point to it, and the ETag SHALL be stored

#### Scenario: Foreign image kept

- **WHEN** the actor's current image is neither empty, a placeholder, nor the sync's own upload path, and the parts that apply to the actor do not include "auch wenn das Bild in Foundry geändert wurde"
- **THEN** the image SHALL NOT be replaced and the summary SHALL name the actor

#### Scenario: Foreign image replaced on request

- **WHEN** the parts that apply to the actor include "Portrait und Token" with "auch wenn das Bild in Foundry geändert wurde", the manifest names the image and the acting user holds `FILES_UPLOAD`
- **THEN** the image SHALL be uploaded and the actor's image field SHALL point to the upload, whatever image the actor had

#### Scenario: Forced image option needs the image part

- **WHEN** "Portrait und Token" is not selected
- **THEN** "auch wenn das Bild in Foundry geändert wurde" SHALL NOT be selectable and SHALL have no effect

#### Scenario: No image served from sephrasto.de

- **WHEN** any sync finishes
- **THEN** neither `img` nor `prototypeToken.texture.src` of any actor SHALL contain a sephrasto.de address

#### Scenario: Upload without the permission to browse files

- **WHEN** an owner holds `FILES_UPLOAD` but not `FILES_BROWSE`
- **THEN** the image SHALL be uploaded without an attempt to create the upload directory, which a group run by a game master SHALL have created even when it uploaded nothing

#### Scenario: Image absent in the manifest

- **WHEN** the manifest's `portrait_url` or `token_url` is null
- **THEN** the corresponding actor image SHALL NOT be cleared

### Requirement: Stored sync data

The system SHALL keep all sync state in flags and one hidden world setting, without changing actor or item data schemas, and SHALL never change an actor's `ownership`.

#### Scenario: Unlinking by deleting the folder

- **WHEN** the root folder is deleted
- **THEN** no group update SHALL be offered anymore, and linked actors SHALL keep working as ordinary actors

#### Scenario: Worlds without a link

- **WHEN** no sync link was ever pasted in a world
- **THEN** no folder, actor, compendium or setting SHALL be created or changed by this capability
