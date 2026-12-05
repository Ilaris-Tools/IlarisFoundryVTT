## Context

The system already imports and syncs single characters from a Sephrasto XML file (`scripts/importer/xml_character_importer.js`) and imports a complete rule database into world compendiums (`scripts/importer/xml_rule_importer/`). Both flows read a local file through `FileReader`, interleave their own confirmation dialogs, and resolve items by name through the pack lists in the world settings (`fertigkeitenPacks`, `talentePacks`, `vorteilePacks`, `waffenPacks`). The actor-directory buttons in `scripts/core/init.js` are gated on `ACTOR_CREATE` and `FILES_UPLOAD`, which default to Assistant GM in Foundry 14 ([CONST.USER_PERMISSIONS](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html)), although the sync itself uploads nothing.

sephrasto.de serves a sync link per group (`backend/app/sync_export.py` and `backend/app/api/sammlungen_link_public.py` in ArneStrehlow/sephrasto-web). One token authorises all of these, each with `Access-Control-Allow-Origin: *`, `ETag` and `If-None-Match` support:

| Address                                                                      | Content                                      |
| ---------------------------------------------------------------------------- | -------------------------------------------- |
| `…/sammlungs-link/{token}/manifest.json`                                     | the manifest; this is the link the GM pastes |
| `…/sammlungs-link/{token}/charaktere/{id}.xml`                               | one character's XML                          |
| `…/sammlungs-link/{token}/charaktere/{id}/portrait.webp`, `…/token.webp`     | one image                                    |
| `…/sammlungs-link/{token}/regeln/ilaris.xml`, `…/regeln/{ref}/{version}.xml` | one complete, merged rule database           |

The legacy prefix `/gruppen-link/` serves the same routes. The manifest (`schema_version` 5) carries `gruppe`, `regelwerke[]` (`ref`, `version`, `name`, `datei`, `url`, `hausregeln_datei`, `hausregeln_url`) and `charaktere[]` (`id`, `art`, `name`, `ordner`, `aktualisiert_am`, `regelwerk {ref, version, name, datei}`, `xml_url`, `json_url`, `portrait_url`, `token_url`, `portrait_etag`, `token_etag`). `art` is `"charakter"` or `"kreatur"`; a creature has `xml_url: null`, `regelwerk: null` and a `json_url`. `ref: null` means the base Ilaris rules. Rule sets apply per character, so one group can mix rule sets and versions. Limits: 30 manifest requests and 600 file requests per minute and token; 404 means invalid or revoked; 429 carries `Retry-After`.

Stakeholders: GMs who manage a group, players who own one character, and the Ilaris-Tools maintainers who review the plan in #522.

## Goals / Non-Goals

**Goals:**

- One paste of the manifest link creates the group folder, its characters with images, and its house-rule compendiums.
- A later update costs one conditional request when nothing changed and otherwise touches only changed characters and the parts the user allows.
- An update never resets play state.
- Every owner of a linked character can refresh it; what the owner may write is decided by Foundry's own permission checks.
- The existing manual XML import and sync keep working and share the same dialog-free cores.

**Non-Goals:**

- An individual link, rule import or write-back for creatures. Creatures of a group are imported (see Creatures).
- Writing anything back to sephrasto.de.
- The zip address of the link.
- Assigning actor ownership to users; the GM does that in Foundry, and the sync never changes `ownership`.
- Serving actor or token images from sephrasto.de URLs. Rejected: every client of every session would load them from a small server; images are copied into the world on a sync click or not at all.
- Manifest links for individual actors. Rejected: the manifest was only needed for images there, and mixing group sync links with per-player links confuses both. Individual actors use the plain XML download link and get no images.
- Relaying a player's request to the GM's client. Rejected: it would let a client trigger file uploads that the GM's permission configuration denies, it only works while a GM is logged in, and a one-line notice achieves the same result with one GM click.
- Generating Pre-Effekte for further spells (#507).

## Decisions

### Feature folder and pure cores

New code lives in `scripts/importer/sephrasto-web/`: `client.js` (fetch, ETag, error mapping), `manifest.js` (validation, normalisation, link normalisation), `diff.js` (status per character and rule set), `folders.js` (path resolution), `images.js` (upload rule), `sync.js` (orchestration), `view.js` (dialog view models and the summary), `texts.js` (fixed German texts and defaults), `dialogs.js` (dialog flows over Handlebars templates in `templates/`), and `hooks.js` (directory buttons and context menus), imported from `scripts/core/hooks.js` like the other features. `manifest.js`, `diff.js`, `view.js`, the path logic of `folders.js` and the decision logic of `images.js` are pure functions over plain data so Jest covers them without Foundry stubs.

`importCharacterFromXml` and `updateActorFromXml` are split into dialog-free cores (`createActorFromCharacterData(characterData, {fileName, folderId, packOrder, flags, markAsImported})` and `applyCharacterDataToActor(actor, characterData, {parts, packOrder})`, both returning a report of missing items and inherited Pre-Effekte) plus the existing dialog wrappers, which call the cores. Alternative considered: calling the existing methods and suppressing dialogs with a flag; rejected because the analysis and confirmation steps are interleaved with the work and a flag would leave two diverging paths.

### Stored data

All new state is flags and one hidden setting; no schema changes. Flags are written under `flags.ilaris`, the path the importer already uses for `xmlImported`. The system id is `Ilaris`, so the code does not rely on `setFlag`/`getFlag` scope validation: it reads `document.flags.ilaris.sephrasto` and writes the path `flags.ilaris.sephrasto` through `update`.

- Root folder: `flags.ilaris.sephrasto = { manifestUrl, gruppe, manifestEtag, letzterSync, updateAuswahl }`.
- Group-linked actor: `flags.ilaris.sephrasto = { quelle: "gruppe", manifestUrl, charakterId, aktualisiertAm, regelwerk: {ref, version}, portraitEtag, tokenEtag, ordner, ordnerId, xmlUrl: null }`. `manifestUrl` is repeated on the actor so an owner can update a character that was moved out of the group folder, and so a group update finds its actors anywhere in the world. `ordnerId` is the folder the sync last placed the actor in.
- Individually linked actor: `flags.ilaris.sephrasto = { quelle: "selbst", xmlUrl }`.
- Unlinked actor: no flag, or the flag set to `null` by "Verknüpfung lösen". Foundry 14 replaced the `-=key` deletion syntax by operators; setting `null` avoids depending on either.
- World setting `sephrastoRegelwerke` (`config: false`, scope `world`, type `Object`): `{ [ref]: { version, name, packIds: { [packKey]: collectionId } } }`; the base rules use the key `ilaris`. `name` is the file name of the first import and decides the pack ids.
- Rule items created or updated by the rule importer: `flags.ilaris.ruleImport = true`.

The change markers `aktualisiertAm` and `regelwerk` are written only by a run that applied "Werte und Fähigkeiten"; an image ETag is written only when the image was handled (uploaded, unchanged, kept as foreign, or absent), not when the upload was skipped for a missing permission. A new actor gets its link at creation without change markers, so an interrupted run is found again by character id and listed as changed.

The link is stored in world data and therefore readable by every connected client. Alternative considered: a client-scoped setting on the GM's browser; rejected because the link would not follow the GM across devices and owners could not update their own character. The token is read-only and revocable, and the import dialog says so.

### Permissions

| Action                                         | Gate                                                            | Reason                                                          |
| ---------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------- |
| Header button "Import Charakter XML"           | `ACTOR_CREATE`                                                  | creates an actor; no upload happens                             |
| Header button "Gruppe von sephrasto.de"        | `game.user.isGM`                                                | creates folders, actors, compendiums and changes world settings |
| Folder action "Von sephrasto.de aktualisieren" | `game.user.isGM`                                                | may create actors and update compendiums and settings           |
| Actor action "Von sephrasto.de aktualisieren"  | `actor.isOwner`, `held`, linked                                 | updates one owned actor                                         |
| Actor action "Mit sephrasto.de verknüpfen"     | `actor.isOwner`, `held`, unlinked                               | writes one flag on an owned actor                               |
| Actor action "Verknüpfung lösen"               | `actor.isOwner` and individually linked, or GM and group-linked | clears one flag; a group link is the game master's              |
| Manual "Sync Character with XML" icon          | `actor.isOwner`, `held`                                         | reads a local file, updates one owned actor                     |
| Image upload inside any of these               | `game.user.can('FILES_UPLOAD')`                                 | Foundry enforces it server-side                                 |

The gates decide what the UI offers, and `sync.js` repeats them before it fetches or writes. Authorisation itself is Foundry's: every write is performed by the acting user's client and checked by the server against that user's permissions. The API documentation does not state which role `CompendiumCollection.createCompendium` requires; a refused creation surfaces as a failed rule set in the summary, and the characters of that rule set are skipped.

### Owner-level update

An owner's update fetches the manifest from the actor's `manifestUrl` (unconditionally: the folder's ETag says nothing about one actor), finds the entry by `charakterId`, fetches `xml_url` and applies the selected parts. Individually linked actors follow the next section instead.

- If the entry's `regelwerk` is a house rule and `sephrastoRegelwerke` records no version or a lower version of its `ref`, the update stops before any write with "Das Regelwerk … (Version …) ist in dieser Welt noch nicht vorhanden. Bitte deine SL, die Gruppe zu aktualisieren." Applying a character against missing or older rules would silently drop or mis-resolve items. The check applies to every user; a game master is told to update the group through its folder, which is where rule sets are imported.
- If a pack in the resolution order is missing or not readable by the user ([CompendiumCollection#testUserPermission](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) with `OBSERVER`), the update stops the same way and names the pack.
- Without `FILES_UPLOAD` the "Portrait und Token" part is disabled in the dialog with a hint, no image is fetched, and when an image did change the summary says "Dir fehlt die Berechtigung, Bilder hochzuladen. Bitte deine SL, sie zu erteilen oder die Gruppe zu aktualisieren." The stored image ETag stays, so the game master's next group update lists the character as changed and uploads the image.
- If the entry is gone from the manifest the update stops with "Dieser Charakter ist nicht mehr Teil der Gruppe."

### Individual XML link for an existing actor

An owner of an unlinked `held` actor can link it with "Mit sephrasto.de verknüpfen". The dialog takes the character's XML download link from sephrasto.de (`…/links/{token}`, served by `backend/app/api/links_public.py` with `Access-Control-Allow-Origin: *`), fetches it once and accepts it only if the response is XML that parses as a character; a PDF link is rejected with "Dieser Link liefert ein PDF. Bitte erstelle auf sephrasto.de einen XML-Download-Link." Confirming writes `flags.ilaris.sephrasto = { quelle: "selbst", xmlUrl }` and opens the update dialog. "Verknüpfung lösen" clears the flag. No actor is created, so `ACTOR_CREATE` is not needed; a GM hands the player an empty character once.

An update of such an actor is the manual XML sync with the file fetched from `xmlUrl`:

- It calls the same apply core and offers the parts Werte und Fähigkeiten (preselected; exactly the manual sync), Ausrüstung and Notizen. There is no image part: the link serves no images, and none are fetched from anywhere else.
- No rule set is imported, no setting is changed, and items resolve against the packs the world has configured. Items that are not found are listed in the summary, as the manual sync does.
- There is no change detection; every click fetches and applies. The link is rate-limited by the server; 404 and 429 map to the same messages as for the sync link.

One actor has at most one link. "Mit sephrasto.de verknüpfen" is not offered on a group-linked actor, whose owner already has the one-click update through the group link. When a GM imports or updates a group and a manifest character has the same name as an individually linked actor anywhere in the world, the dialog offers it as _verknüpfen?_; adopting it replaces the individual link with the group link (`quelle: "gruppe"`) and places the actor in the group's folder like a new character. The XML link carries no character id, so this match is by name and always needs the GM's confirmation.

A manual XML sync from a file stays possible on every owned actor. On a group-linked actor it clears the stored `aktualisiertAm`, so the next group update lists the character as _aktualisiert_ and brings it back to the sephrasto.de state even if nothing changed there.

The link dialog carries a visibility notice like the group import: the address is stored on the actor and readable by everyone in the world.

### Change detection

`diff.js` compares the manifest with the actors linked to it (`quelle: "gruppe"` and the same `manifestUrl`, anywhere in the world): a character is _aktualisiert_ when `aktualisiert_am` or its rule-set identity differs from the actor's flags or an image ETag differs; _neu_ when no actor carries its `id`; _verknüpfen?_ when no actor carries its `id` but an unlinked `held` actor of the same name sits in the folder tree or an individually linked one exists anywhere in the world; _nicht mehr in der Gruppe_ for actors whose `charakterId` is absent; _nicht unterstützt_ for a kind that is neither `charakter` nor `kreatur`. Several actors can carry the link of one character (a duplicated actor keeps its flags); each gets its own row. Names are compared trimmed and case-insensitively. New and changed rows are preselected; a _verknüpfen?_ row is not, because a name match is a guess the game master has to confirm. Rule sets are _neu_, _Version a → b_ or _unvollständig_ against `sephrastoRegelwerke`; a version below the recorded one counts as present, because the world keeps one set of compendiums per rule set and a group that is behind must not take them back.

A manifest answered with 304 short-circuits to "Alles aktuell", with a "Trotzdem anzeigen" button that fetches the manifest unconditionally (to re-apply with other parts, for example). Three rules keep the conditional request honest. The folder's manifest ETag is stored only when the run had no failure and a second diff after the run shows no row that is new, waits to be linked or is changed; an entry the game master left out, or a change to a part that was switched off, therefore shows up again instead of ending in "Alles aktuell". The request is sent without `If-None-Match` while any linked actor has a cleared change marker, because a manual XML sync changes the actor but not the manifest. And it is sent without it while a rule set of a linked actor is recorded as incomplete.

A sync link can be revoked and created again; the group behind it stays the same. `normalizeManifestUrl` reads the older `/gruppen-link/` form as `/sammlungs-link/`, so one group has one address. When a pasted link is on no folder, the import looks for a linked group folder with the manifest's group name that holds an actor linked to one of the manifest's entries. Such a folder is that group under another link: the plan is built for it, the dialog says so, and the run stores the new address on the folder and on every actor linked to the old one. Name and a shared character are both required, because one character can be a member of two collections. Alternative considered: matching by character ids alone; rejected because it would merge two different groups that share a member.

Findings of the re-review of these rules, fixed afterwards: the replacement is accepted only when the stored link and the pasted one are on the same server, because a group's name and character ids are readable by every player and must not be enough to move a group to another server; and folder and actors are moved to the new link at the start of the run, before any file is fetched, so a run that is cut off does not leave them on different links. "Ausrüstung" and "Notizen" are deliberately not part of the comparison after a run: the change marker follows "Werte und Fähigkeiten", and a game master who keeps equipment or notes in Foundry would otherwise never see "Alles aktuell".

### Rule sets and resolution

For each needed house-rule set the client fetches `hausregeln_url`, the file that holds only what the house rules add or change (`<Remove>` markers plus complete changed or new elements), and calls `XMLRuleImporter.updateAndSyncPacks` with a `File` named after the rule set, never `importAndCreatePacks`, which creates another compendium folder on every call. `updateAndSyncPacks` gained a `notify` option (the sync reports in its own summary) and returns the rule set's pack ids by pack key. The file name decides the pack ids, so a rule set keeps the name of its first import even when it is renamed on sephrasto.de, and a second rule set of the same name gets a suffix from the first characters of its `ref`. The world keeps one set of compendiums per `ref`: when a group mixes versions of one rule set, the highest version is imported. The resulting pack ids are added without duplicates to `fertigkeitenPacks`, `talentePacks`, `vorteilePacks`, `waffenPacks`, `manoeverPacks` and `waffeneigenschaftenPacks`, and never to `abgeleiteteWertePacks`, because that would change derived-value formulas for the whole world; the summary points this out and, because these settings are registered with `requiresReload`, recommends reloading the world. Order is fixed: rule sets, settings, characters. A rule set that fails to import is reported and its characters are skipped.

The first implementation imported the complete merged database (`url`). The independent review and a test with two rule sets in Foundry showed what that costs: the rule importer converts rules from Sephrasto's XML with less automation than the system's hand-maintained compendiums (8 Vorteile such as Glück lost their effects, 44 of 71 manoeuvres their modifiers), and every manoeuvre appeared once per rule set in the attack dialog. With the house-rule file the rule-set packs hold a handful of entries, a character resolves them first and everything else in the system packs, and a download is a few kilobytes instead of 1.2 MB. `<Remove>` markers are ignored: a character from sephrasto.de does not have what its rules removed, and the system pack keeps the entry for everyone else. The base rules are never imported: the system's own compendiums are the base rules. An option to import them as world compendiums existed until the maintainer's feedback of 2026-12-05 and was removed, because such a copy is wired after the system's packs and resolved first for every base-rule character, with the same loss of automation (see "Feedback of 2026-12-05"). The manifest falls back to `url` when it names no house-rule file.

Only pack ids that are new to a rule set are added to the settings, so a pack the game master deselected stays deselected. A failure is graded: a compendium that could not be created or written fails the rule set (not recorded, characters wait); single entries that failed leave it recorded with `unvollstaendig: true`, its characters are synchronised and the next update imports it again; a recorded pack that no longer exists counts the same. A first import does not adopt world packs that already carry its pack names (a manual rule import of the same file name); it gets a suffixed name like a second rule set of the same name.

Three refinements came from the re-review. A rule set that counts as incomplete is repaired only by a manifest that names the recorded version, never by an older one. Before the first compendium of a new rule set is created, the registry keeps the rule set's name with `version: null`: such an entry counts as "not imported" everywhere, but an import that failed or was cut off is repeated under the same name instead of taking its own leftovers for a manual rule import. Base-rule compendiums a world may still hold never switch the conditional request off. The rule importer reports an entry Foundry did not create (Foundry logs an invalid document and returns without it) as an entry error, so such a rule set counts as incomplete; a rejected update of an existing entry cannot be told from an update without changes and stays unreported.

`findItemInCompendium` accepts an optional ordered pack list. For a character on rule set R the order is R's packs, then the configured settings. Without this, every character in a mixed group would resolve against the first listed rule set.

A house-rule pack contains every base spell but without Pre-Effekte, because the rule importer does not generate them. When a `zauber`, `liturgie` or `anrufung` resolves to an item without `system.preEffects`, the same-named item in the system packs (`Ilaris.zauberspruche-und-rituale`, `Ilaris.liturgien-und-mirakel`, `Ilaris.zaubertricks-advanced`) supplies them for the actor item only. Alternative considered: copying Pre-Effekte into the house-rule pack; rejected because the copy would go stale. `preEffects` joins `CompendiumUpdater.FOUNDRY_ONLY_PROPERTIES` so Pre-Effekte a GM maintains on a house-rule item survive a version bump.

### Parts and play state

The update dialog offers four parts, remembered per root folder in `updateAuswahl`. "Werte und Fähigkeiten" and "Portrait und Token" are preselected by default; that is the manual XML sync plus images.

| Part                  | Effect                                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Werte und Fähigkeiten | attributes, bought energy, all rule-derived items and Eigenheiten (exactly the manual sync core)                            |
| Ausrüstung            | weapons and armour from the XML replace XML-imported or same-named ones and keep their equip state; other items always stay |
| Notizen               | `system.notes`, only when the XML carries notes                                                                             |
| Portrait und Token    | only when the manifest names the file, its ETag changed, and the current image is empty or still the sync's own upload      |

A new character is always created completely; the parts apply to existing actors.

No part ever writes `system.gesundheit.wunden`, `system.gesundheit.erschoepfung` or `system.schips.schips_stern`. The current energies `asp_stern`, `kap_stern` and `gup_stern` are only lowered to a maximum that dropped below them. The maximum is the one the system derives after the sync (`system.abgeleitete.asp|kap|gup`): bought minus bound energy plus what Vorteile such as Zauberer or Geweiht grant through their effects. The first implementation compared with bought minus bound alone and so took away energy that comes from a Vorteil; the importer now writes the values, lets the actor prepare, and aligns the current values afterwards (`alignCurrentEnergies`). The proposal assumed the importer reset the current GuP; reading the code showed a different defect: it wrote GuP to `system.energien.gup`, which the `held` data model does not define, so bought GuP were never imported. The importer now writes all three energies to the `held` fields in `system.abgeleitete` (`*_zugekauft`, `g*`) and gives a newly created character full current energy.

### Folders and images

The root folder is named after `manifest.gruppe` (editable on import). Each `ordner` path becomes a folder chain below it; existing folders are reused by name. [CONST.FOLDER_MAX_DEPTH](https://foundryvtt.com/api/v14/variables/CONST.FOLDER_MAX_DEPTH.html) is 4 and the root uses one level; deeper segments are joined with " / " into the deepest allowed folder and listed in the summary. On update an actor moves only if its `ordner` changed and it still sits where the sync last put it (`ordnerId`). Nothing is deleted: removed characters and emptied folders are reported. Pasting the link of an already imported group opens the update of its folder instead of creating a second one.

Images are downloaded and uploaded with [FilePicker.upload](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html) (`source` `data`, `notify: false`) to `worlds/<world>/sephrasto/<charakterId>-portrait.webp` and `-token.webp`; stable names make a re-upload an overwrite. The directory is created with `FilePicker.createDirectory`; "already exists" is not an error. `img` and `prototypeToken.texture.src` are set with a cache-busting query of the ETag. A `null` in the manifest never clears an image, and a placeholder counts as empty: Foundry's `icons/svg/mystery-man.svg` and the two images `IlarisActor.createDocuments` gives a new `held` or `kreatur` actor (`…/kreaturentypen/humanoid.png`, `…/tier.png`). Without the latter no imported actor ever got its portrait; the first run inside Foundry showed that. Tokens already placed on a scene keep their own texture; they point at the same file and show the new image once the browser cache lets go. Uploaded files are never deleted.

### Rule-updater fixes

1. A Vorteil with `sephrastoScript` is updated in place instead of deleted and recreated, keeping `_id`, `img`, `folder`, `flags` and `ownership`; its script-derived `system` fields come from the XML again and the existing effect replacement stays. The old code meant to exempt Kampfstile (Kategorie 3, 5, 7) but read `system.kategorie`, which the converter stores as `system.gruppe`, so the exemption never applied; it now does, and a Kampfstil keeps its hand-maintained Foundry script.
2. Created and updated items get `flags.ilaris.ruleImport`. Only flagged items are deleted when absent from the XML; unflagged leftovers are returned as `kept` and reported.
3. `findMatchingPacks` matches the exact expected pack names instead of substrings; `getPackIds` returns them by pack key.
4. `preEffects` joins `FOUNDRY_ONLY_PROPERTIES`.
5. A rename on the Sephrasto side remains delete plus create, because the name is the key; documented.
6. An entry type the rule set had no pack for gets its pack on an update, beside the others; before, these entries were dropped. A rule file without entries creates neither folder nor pack.
7. A Vorteil that lost its script loses the effects an earlier script generated (flag `sourceType: "vorteil"`); effects added by hand stay.
8. Foundry 14 ignores the `folder` named in `createCompendium`; a new pack is moved with `setFolder` afterwards.
9. The warning about missing compendiums follows `notify`.

The attack dialog and the Angriff sheet read the configured manoeuvre packs through `loadConfiguredManoevers` (`scripts/items/data/manoever-packs.js`), which keeps one entry per name, from the pack configured last. A house-rule manoeuvre thereby replaces the system's entry of the same name instead of standing next to it. The pack settings are world-wide, but the packs that take part are chosen per actor first (`manoeverPackIdsFor`, raised by the system's main developer on 2026-12-05): a `held` actor that a group import linked to a rule set reads the system's packs, the packs that belong to no synchronised rule set and the packs of its own rule set, never those of another rule set. Two rule sets that change the same manoeuvre therefore do not collide for imported characters. The name alone is still compared inside the remaining packs, where the order decides on purpose (overlay above system). Actors without a rule set of their own (not linked, individual XML link, creatures) read every configured pack, so for them the rule set configured last wins; a manual rule import applies to everyone. The opposed-roll handler (`combat_dialog_handlers.js`) only checks that a chosen defence manoeuvre comes from a configured pack and is unchanged.

### UI

The actor-directory header keeps the "Import Charakter XML" button (class `import-xml-character`, now gated on `ACTOR_CREATE` alone) and gets a second button "Gruppe von sephrasto.de" for game masters. The proposal planned one "Sephrasto" button with a menu; two plain buttons follow the precedent of the compendium directory ("Import Regeln XML", "Update Regeln XML"), need no custom menu component, and leave the locator of E2E-016 untouched. The linked root folder gets a cloud icon in its header and a context-menu entry; owned `held` actors get a cloud icon when linked and a chain icon when unlinked, next to the existing manual sync icon, and the same actions plus "Verknüpfung lösen" in the context menu. The directory code moved from `scripts/core/init.js` to `scripts/importer/sephrasto-web/hooks.js`.

Dialogs use `DialogV2.wait` with content rendered from Handlebars templates in `scripts/importer/sephrasto-web/templates/`, the pattern of the existing rule import dialog, instead of custom `ApplicationV2` subclasses: every dialog here is a form with a confirm and a cancel button and needs no state of its own. The group import is two steps: the link dialog, then the same dialog the update uses (group, rule sets, character rows with status and checkbox, parts), extended by the folder name and the visibility notice. A link that fails to load reopens the link dialog with the message. One summary dialog closes every run; progress uses the importer's overlay with the text set as text.

Everything from sephrasto.de (group, character, folder and rule-set names) is untrusted: it reaches the page only through Handlebars' escaping `{{ }}`, `textContent`, or window titles, and notifications are sent with `clean: true`.

### Feedback of 2026-12-05

The maintainer tried the import with a large collection and gave feedback that changed four things.

- **Buttons out of reach.** `DialogV2` limits a dialog to the window's height but lets its form overflow, so with a long list the footer with the buttons lay below the window and could not be scrolled to. Every sync dialog now carries the class `ilaris-sephrasto-dialog`; its styles let `.dialog-content` scroll and keep `.form-footer` fixed. The list itself scrolls inside `min(35vh, 22rem)`.
- **Select all or none.** A box "Alle auswählen" with a counter sits above the list, outside its scroll area, so it stays in view. `select-all.js` holds the wiring and works on the few members of a checkbox it needs, so Jest covers it without a DOM. Alternative considered: a box in the table header; rejected because the header scrolls away with a long list, and a sticky header needs an opaque background that fits every Foundry theme.
- **Manifest link.** The tutorial marked the ZIP row of the sync-link dialog. The client never requests the ZIP: `normalizeManifestUrl` completes the ZIP address to its manifest and only that address is stored, so both forms cost the server the same. The ZIP form stays accepted for that reason; tutorial, FAQ and the hint in the link dialog now name the manifest link and say that the ZIP is never downloaded.
- **Base-rules option removed.** With house rules as an overlay the option had no use left, and it did harm: the converted copy of the base rules was added to the pack settings and looked up first for base-rule characters, so Vorteile lost effects the system's entries have, and its manoeuvres replaced the system's in the attack dialog. `neededRuleSets` leaves `ref: null` out, and `packOrderFor` returns nothing for a base-rule character, also in a world that still holds such compendiums.

## API Surface

(a) Foundry classes used: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Folder](https://foundryvtt.com/api/v14/classes/foundry.documents.Folder.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [FilePicker](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html), [User](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) with `foundry.applications.handlebars.renderTemplate`, [ActorDirectory](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.tabs.ActorDirectory.html), [Notifications](https://foundryvtt.com/api/v14/classes/foundry.applications.ui.Notifications.html). Constants: `CONST.FOLDER_MAX_DEPTH`, `CONST.USER_PERMISSIONS`.

(b) Hooks listened to: `renderActorDirectory(application, element)` (existing listener, moved), and from the documented `get{Document}ContextOptions(application: ApplicationV2, menuItems: ContextMenuEntry[])` family `getFolderContextOptions` and `getActorContextOptions`. The Foundry 14 [ContextMenuEntry](https://foundryvtt.com/api/v14/interfaces/foundry.ContextMenuEntry.html) is `{ label, icon, visible, onClick(event, target) }`; earlier versions used `{ name, icon, condition, callback(target) }`. The entries carry both sets of keys and find the target element among the arguments. The hidden setting is registered in `registerIlarisGameSettings()`, not in a hook of its own. No hooks are triggered.

(c) `foundry.utils` helpers: `deepClone` in the importer. `foundry.utils.fetchWithTimeout` was considered for `client.js`; the client wraps `fetch` itself with an `AbortController` because it needs `cache: 'no-store'`, `credentials: 'omit'` and its own mapping of 304, 404, 429 and network failures, and one code path is easier to test than a helper plus error translation. `randomID` is not needed because ids come from the manifest.

## Testing Strategy

- Pure-function Jest suites (no Foundry stubs): `manifest.spec.js`, `diff.spec.js`, `view.spec.js`, and the path and decision parts of `folders.spec.js` and `images.spec.js`.
- Stubbed suites following the existing `_spec` patterns: `client.spec.js` (mocked `fetch`: 200 with ETag, `If-None-Match`, 304, 404, 429 with and without `Retry-After`, network error, non-JSON), `sync.spec.js` and `individual-link.spec.js` on an in-memory world (`_spec/world.js`: actors, folders, settings, routed `fetch`, upload target; the rule importer is mocked, the character importer's cores are real), importer specs for play-state preservation, the dialog-free cores, pack-ordered resolution and Pre-Effekt inheritance, and `compendium-updater.spec.js` for the updater fixes. The node test environment has no `DOMParser`, so the sync suites stub XML parsing and leave it to the importer's own tests and the E2E case.
- `hooks.js` and `dialogs.js` are DOM and Foundry glue without unit tests; their decisions (`canLink`, `canUpdate`, `canUnlink`, view models, summary) are tested in the modules they call.
- E2E: `e2e-016-xml-import` stays as it is. New `e2e-035-sephrasto-web-sync` with Playwright routes serving a manifest, XML, WebP and rule XML for `https://sephrasto.de/**`. Flows: preview before import, GM import with folders, images and a house-rule Vorteil, unchanged second run (304), changed third run with folder move and preserved wounds, owner update as a player without `FILES_UPLOAD`, no action on a foreign actor, linking the player's baseline hero to an XML download link.

## Risks / Trade-offs

- [Link readable by all players] → read-only, revocable, stated in the import dialog and in `docs/faq.md`.
- [Large change] → task groups let the importer fixes merge before the sync feature; pure cores are tested first.
- [Server contract drifts again, as it did from schema 4 to 5] → strict `schema_version === 5` check with a clear "System bzw. Link aktualisieren" message before any write; the fixture manifest is copied from the server's own test data.
- [Rule import is slow for a full database] → runs once per `(ref, version)`; unchanged rule sets are skipped; progress overlay names the step.
- [Inherited Pre-Effekte contradict a house-ruled spell] → the summary lists "Pre-Effekte vom Ilaris-Standard übernommen"; a GM can maintain own Pre-Effekte on the house-rule item, which then win and survive updates.
- [Legacy rule packs without the import flag keep stale items] → reported in the update result; flagged from the first update on.
- [Partial failure mid-run] → nothing is created before the manifest validates; the summary lists what finished and what did not; a rerun is idempotent because actors are matched by `charakterId`.
- [Individually linked character on house rules the world lacks] → items that are not found are listed in the summary, the same outcome as today's manual XML sync; the XML link carries no rule-set identity to check beforehand.
- [Player overrides a group character by hand] → only through the manual XML sync or manual edits, as today; the manual sync clears the change marker, so the GM's next group update restores the sephrasto.de state.
- [Two entry points confuse users] → one actor-level control: unlinked owned actors show "verknüpfen", linked ones show "aktualisieren"; `docs/faq.md` explains both paths.
- [Relaxed gate on the manual sync icon] → an owner could already edit every field by hand; the sync writes nothing an owner cannot write.
- [A pasted link points the client at other servers] → ids and refs must be UUIDs, markers and ETags text, and every address in a manifest must have the origin of the manifest address; checked before any write and before any file request.
- [An owner rewrites the link flags of their actor] → the update of one actor uses the group address only when a linked group folder carries it too; folder flags are writable by game masters only.
- [Regenerated-link detection merges two groups] → needs the same group name and a shared character; the dialog says what will happen before anything is written. Two collections of the same name that share a member would be taken for one group; the game master can cancel.
- [House rules change a rule the converter cannot automate] → only the entries the house rules touch are affected; `modifyRS`, `modifySchiP` and `modifyGuPBasis` are examples the script converter does not turn into effects.

### Creatures

A manifest entry with `art: "kreatur"` names a `json_url`. The file is the interchange format `sephrasto-kreaturen` version 1 with one creature (`schema_version` 1): `name`, `beschreibung`, `typ`, `attribute` (probe values), `werte` (WS, WS\*, MR, INI, AsP, KaP, GuP, SchiP), `bewegung`, `angriffe`, `eigenschaften` (rule references by `typ` and `key`, with `parameter` and `notiz`), `fertigkeiten` and `abschnitte`. It carries stable keys only: no rule texts and no rule set travel along, and the manifest gives a creature no `regelwerk`.

`kreatur.js` maps the file to a `kreatur` actor as a pure function over the parsed file and a lookup for compendium entries:

| Source                                        | Target                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`, `beschreibung`                        | actor name, `system.kurzbeschreibung`                                                                                                                                                                                                                                                                             |
| `typ`                                         | `system.kreaturentyp` (Dämon → `daemon`, Untoter and Ghul → `untot`, Dschinn and Elementarer Meister → `elementar`, …; unknown → `humanoid`)                                                                                                                                                                      |
| `attribute`                                   | `system.attribute.<X>.pw`; an attribute or value the file omits is 0, which the creature sheet shows greyed out                                                                                                                                                                                                   |
| `werte`                                       | `system.kampfwerte.ws`, `ws_stern` (WS when WS\* is absent), `mr`, `ini`; energies to `system.energien.<e>.max`; SchiP to `system.schips.schips`; `Koloss` to `kampfwerte.koloss`                                                                                                                                 |
| `bewegung`                                    | Boden → `kampfwerte.gs`, Schwimmend → `kampfwerte.gs_schwimmend`; other kinds go into an `info` item "Bewegung"                                                                                                                                                                                                   |
| free trait "Koloss <n>"                       | additionally `kampfwerte.koloss`                                                                                                                                                                                                                                                                                  |
| `angriffe`                                    | `angriff` items: `typ` Nah or Fern, `at`, `vt`, `tp`, `rw`, `lz`, `haerte` and `wm_at` from `konfiguration`, `eigenschaften` as `{name, text}`                                                                                                                                                                    |
| `eigenschaften` of `typ` Kreatureneigenschaft | `eigenschaft` items; title and text from the shipped table of base traits, a free trait keeps its own name                                                                                                                                                                                                        |
| `eigenschaften` of `typ` Vorteil or Regel     | `vorteil` items when the name is in the Vorteil packs, otherwise `eigenschaft` items (a Regel also looks in the Manöver packs for its text)                                                                                                                                                                       |
| `fertigkeiten`                                | with a value: a `freiesTalent` item with `pw` and the text of the Talent pack entry; `profan` is false when the name is an übernatürliche Fertigkeit in the packs. Without a value (a free skill such as "Händler (meisterlich)"): one `info` item "Freie Fertigkeiten"                                           |
| `fertigkeiten` entry "Skill (Spell, …)"       | when the skill is an übernatürliche Fertigkeit in the packs: a non-profane `freiesTalent` for the skill and one `zauber`, `liturgie` or `anrufung` item per spell, copied from the Talent packs with `fertigkeiten` set to the skill, because the sheet derives a spell's probe value from the skill of that name |
| `abschnitte` without entries                  | `info` items                                                                                                                                                                                                                                                                                                      |
| `abschnitte` with entries                     | an `info` item with the text, and per entry a non-profane `freiesTalent` with the entry value as `pw`                                                                                                                                                                                                             |
| `quelle`                                      | an `info` item "Quelle"                                                                                                                                                                                                                                                                                           |

A trait label follows sephrasto-web: title, the `stufe` parameter as a roman numeral, the other parameters in brackets, the note after a dash ("Resistenz II (Feuer)"). A Vorteil with a parameter is looked up in the notation of the Ilaris packs first ("Angepasst (Wasser) II"), then under its key ("Angepasst II"). A free trait without a key is text and is never reported as unresolved. An attack range such as "1-8" is stored as its upper bound, because the field is a number.

Vorteile and Regeln are copied with name, text, group and prerequisite only, as the creatures of the system compendium have them. Their scripts and effects are written for heroes and would change values the file already gives as final. Entries that no pack knows are created with their name and listed in the summary.

Every item the mapping creates carries `flags.ilaris.sephrastoImport`. An update replaces exactly these items and the mapped system fields, sets the maxima of the energies and caps the current values; wounds, exhaustion, current energy, current SchiP and items added by hand stay. The update creates the items one request at a time: the sheet lists items in creation order, and Foundry 14 does not keep the order of documents created in one batch (checked in 14.363: eight items sent as A–H came back as A, C, B, D, F, E, G, H). `Actor.create` with embedded items keeps their order. Creatures have one part, "Werte und Fähigkeiten"; Ausrüstung and Notizen do not apply. Images follow the character rule; the creature-type icons of the system count as "no image yet", and a new creature without images gets the icon of its type.

In the diff a creature is a row like a character, matched by its id, with the kind in the detail column. A candidate for "verknüpfen?" must be an actor of the same kind. Change reasons are `aktualisiert_am`, the image ETags and the folder; there is no rule-set reason. An owner can update a linked creature like a linked character. An entry that is neither a character nor a creature, or a creature without a file address, is listed as not supported.

The table of base traits (`kreaturenregeln.js`, 24 traits and 8 creature weapon properties) is taken from `backend/app/data/kreaturenregeln.xml` of sephrasto-web. A key the table does not know is imported under the name the file gives or under its key, and the summary names it.

### Tutorial and changelog

The maintainers asked for an illustrated tutorial as a journal. It is a JournalEntry "Übersicht: Sephrasto-Web-Sync" in the system compendium `kurzuebersichten` ("Guides & Tutorials"): the source JSON in `comp_packs/kurzuebersichten/_source/`, its page HTML in `_source/templates/sephsyncpage0001.html` (merged by `npm run pack-all`), and twelve screenshots with red frames under `assets/images/tutorial/sephrasto-sync-*.png`. The screenshots come from a local instance of the sephrasto-web server code and from Foundry 14.363 with invented characters; no request went to sephrasto.de.

The journal and its page use valid Foundry ids (16 alphanumeric characters: `sephrastosync001`, `sephsyncpage0001`). The older tutorial journals use shorter ids (`kurzimport001`, `hausregel001`, …). Foundry loads such a document with `id` and `uuid` `null`, so an enriched `@UUID` link to it carries no `data-uuid` and a click opens nothing. That is existing behaviour outside this change and is reported to the maintainers; this change does not touch those journals, and the new tutorial names them in plain text instead of linking them.

The changelog entry follows the pattern `utils/changelog-parser.js` reads: under `### v14.3` (the release this change ships in; 14.2 ships without it) a `#### Breaking Changes` block with `Import erforderlich: Nein`, a `Tutorials:` line with the journal's `@UUID` link, and the user-facing bullets. The parser strips both marker lines from the dialog content, so the first bullet links the journal inline as well; that link is what the "Wichtige Änderungen" dialog shows. The chat announcement (`announceMajorRelease`) is posted once per major version and therefore not for 14.3; that code is unchanged. `breaking-changes-14.3.hbs` and its metadata are generated by the release workflow once `system.json` says 14.3.0.

Shared table styles of the system (`tr` backgrounds in `scripts/actors/styles/sidebar.css`) apply to every table in the client. The sync dialogs reset them for their own table; the journal avoids tables.

## Migration Plan

No data migration. Ship behind no flag: nothing changes until a link is pasted, apart from the listed fixes. Rollback is a code revert; folders, actors, compendiums, flags and uploaded images are ordinary world data and stay usable.

## Open Questions

- Answered: flags are read and written by path, so the `setFlag` scope question does not arise.
- Answered: the folder and actor context menus use `getFolderContextOptions` and `getActorContextOptions` from the documented hook family; the header icons through `renderActorDirectory` do not depend on them.
- Answered: the community wiki lists `foundry.utils.fetchJsonWithTimeout`; it cannot send `If-None-Match` or expose the status and `ETag`, so `client.js` keeps its own `fetch` wrapper with a timeout.
- Open: which role `CompendiumCollection.createCompendium` requires in v14. The documentation does not say; the import reports a refused creation per rule set. A full GM creates the rule packs (seen in the E2E run); an Assistant GM has not been tried.
- Answered (2026-12-04): E2E-035 and E2E-016 pass against Foundry 14.363 with the E2E baseline world. The selectors for folder headers and directory entries are confirmed; the run uncovered the placeholder-image defect described under Folders and images.
- For maintainers in #522: the group update offers every character of a bumped rule set even when its `aktualisiert_am` is unchanged (they compute against new rules).
