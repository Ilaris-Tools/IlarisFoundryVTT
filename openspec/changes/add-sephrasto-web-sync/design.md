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

- Importing creatures (`art: "kreatur"`); they are listed and reported only. A follow-up issue covers a creature importer.
- Writing anything back to sephrasto.de.
- The zip address of the link.
- Assigning actor ownership to users; the GM does that in Foundry, and the sync never changes `ownership`.
- Serving actor or token images from sephrasto.de URLs. Rejected: every client of every session would load them from a small server; images are copied into the world on a sync click or not at all.
- Manifest links for individual actors. Rejected: the manifest was only needed for images there, and mixing group sync links with per-player links confuses both. Individual actors use the plain XML download link and get no images.
- Relaying a player's request to the GM's client. Rejected: it would let a client trigger file uploads that the GM's permission configuration denies, it only works while a GM is logged in, and a one-line notice achieves the same result with one GM click.
- Generating Pre-Effekte for further spells (#507).

## Decisions

### Feature folder and pure cores

New code lives in `scripts/importer/sephrasto-web/`: `client.js` (fetch, ETag, error mapping), `manifest.js` (validation, normalisation), `diff.js` (status per character and rule set), `folders.js` (path resolution), `images.js` (upload rule), `sync.js` (orchestration), `dialogs/` (AppV2 applications with Handlebars templates), and `hooks.js` (directory buttons and context menu), imported from `scripts/core/hooks.js` like the other features. `manifest.js`, `diff.js`, the path logic of `folders.js` and the decision logic of `images.js` are pure functions over plain data so Jest covers them without Foundry stubs.

`importCharacterFromXml` and `updateActorFromXml` are split into dialog-free cores (`createActorFromCharacterData(characterData, {folderId, packOrder, flags})` and `applyCharacterDataToActor(actor, characterData, {parts, packOrder})`) plus the existing dialog wrappers, which call the cores. Alternative considered: calling the existing methods and suppressing dialogs with a flag; rejected because the analysis and confirmation steps are interleaved with the work and a flag would leave two diverging paths.

### Stored data

All new state is flags and one hidden setting; no schema changes. Flags are written under `flags.ilaris`, the path the importer already uses for `xmlImported`. The apply phase verifies whether `setFlag` accepts this scope given the system id `Ilaris`, and otherwise writes the flag path through `update`.

- Root folder: `flags.ilaris.sephrasto = { manifestUrl, gruppe, manifestEtag, letzterSync, updateAuswahl }`.
- Group-linked actor: `flags.ilaris.sephrasto = { quelle: "gruppe", manifestUrl, charakterId, aktualisiertAm, regelwerk: {ref, version}, portraitEtag, tokenEtag, ordner }`. `manifestUrl` is repeated on the actor so an owner can update a character that was moved out of the group folder.
- Individually linked actor: `flags.ilaris.sephrasto = { quelle: "selbst", xmlUrl }`.
- World setting `sephrastoRegelwerke` (`config: false`, scope `world`): `{ [ref]: { version, name, packIds } }`.
- Rule items created or updated by the rule importer: `flags.ilaris.ruleImport = true`.

The link is stored in world data and therefore readable by every connected client. Alternative considered: a client-scoped setting on the GM's browser; rejected because the link would not follow the GM across devices and owners could not update their own character. The token is read-only and revocable, and the import dialog says so.

### Permissions

| Action                                                           | Gate                                                    | Reason                                                          |
| ---------------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------- |
| Header menu entry "Charakter aus XML importieren"                | `ACTOR_CREATE`                                          | creates an actor; no upload happens                             |
| Header menu entry "Gruppe von sephrasto.de importieren"          | `game.user.isGM`                                        | creates folders, actors, compendiums and changes world settings |
| Folder action "Von sephrasto.de aktualisieren"                   | `game.user.isGM`                                        | may create actors and update compendiums and settings           |
| Actor action "Von sephrasto.de aktualisieren"                    | `actor.isOwner` and the actor is linked                 | updates one owned actor                                         |
| Actor action "Mit sephrasto.de verknüpfen" / "Verknüpfung lösen" | `actor.isOwner`, `held`, unlinked / individually linked | writes one flag on an owned actor                               |
| Manual "Sync Character with XML" icon                            | `actor.isOwner`                                         | reads a local file, updates one owned actor                     |
| Image upload inside any of these                                 | `game.user.can('FILES_UPLOAD')`                         | Foundry enforces it server-side                                 |

The gates decide what the UI offers. Authorisation itself is Foundry's: every write is performed by the acting user's client and checked by the server against that user's permissions. Whether `CompendiumCollection.createCompendium` admits Assistant GMs is verified at apply time; if it does not, the import reports the rule sets it could not create.

### Owner-level update

An owner's update fetches the manifest from the actor's `manifestUrl`, finds the entry by `charakterId`, fetches `xml_url` and applies the selected parts. Individually linked actors follow the next section instead.

- If the entry's `regelwerk` is a house rule whose `(ref, version)` is not the one recorded in `sephrastoRegelwerke`, the update stops before any write with "Das Regelwerk … (Version …) ist in dieser Welt noch nicht vorhanden. Bitte deine SL, die Gruppe zu aktualisieren." A non-GM cannot update compendiums, and applying a character against the wrong rules would silently drop or mis-resolve items.
- If a pack in the resolution order is not readable by the user ([CompendiumCollection#testUserPermission](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html)), the update stops the same way and names the pack.
- Without `FILES_UPLOAD` the "Portrait und Token" part is disabled in the dialog with a hint, and when an image did change the summary says "Dir fehlt die Berechtigung, Bilder hochzuladen. Bitte deine SL, sie zu erteilen oder die Gruppe zu aktualisieren."
- If the entry is gone from the manifest the update stops with "Dieser Charakter ist nicht mehr Teil der Gruppe."

### Individual XML link for an existing actor

An owner of an unlinked `held` actor can link it with "Mit sephrasto.de verknüpfen". The dialog takes the character's XML download link from sephrasto.de (`…/links/{token}`, served by `backend/app/api/links_public.py` with `Access-Control-Allow-Origin: *`), fetches it once and accepts it only if the response is XML that parses as a character; a PDF link is rejected with "Dieser Link liefert ein PDF. Bitte erstelle auf sephrasto.de einen XML-Download-Link." Confirming writes `flags.ilaris.sephrasto = { quelle: "selbst", xmlUrl }` and opens the update dialog. "Verknüpfung lösen" removes the flag. No actor is created, so `ACTOR_CREATE` is not needed; a GM hands the player an empty character once.

An update of such an actor is the manual XML sync with the file fetched from `xmlUrl`:

- It calls the same apply core with the parts Werte und Fähigkeiten, Ausrüstung and Notizen. There is no image part: the link serves no images, and none are fetched from anywhere else.
- No rule set is imported, no setting is changed, and items resolve against the packs the world has configured. Items that are not found are listed in the summary, as the manual sync does.
- There is no change detection; every click fetches and applies. The link is rate-limited by the server; 404 and 429 map to the same messages as for the sync link.

One actor has at most one link. "Mit sephrasto.de verknüpfen" is not offered on a group-linked actor, whose owner already has the one-click update through the group link. When a GM imports or updates a group and a manifest character has the same name as an individually linked actor anywhere in the world, the dialog offers it as _verknüpfen?_; adopting it replaces the individual link with the group link (`quelle: "gruppe"`) and places the actor in the group's folder like a new character. The XML link carries no character id, so this match is by name and always needs the GM's confirmation.

A manual XML sync from a file stays possible on every owned actor. On a group-linked actor it clears the stored `aktualisiertAm`, so the next group update lists the character as _aktualisiert_ and brings it back to the sephrasto.de state even if nothing changed there.

The link dialog carries a visibility notice like the group import: the address is stored on the actor and readable by everyone in the world.

### Change detection

`diff.js` compares the manifest with the folder's actors: a character is _aktualisiert_ when `aktualisiert_am` or `regelwerk.version` differs from the actor's flags or an image ETag differs; _neu_ when no actor carries its `id`; _verknüpfen?_ when no actor carries its `id` but a `held` actor of the same name sits in the folder tree or is individually linked anywhere in the world; _nicht mehr in der Gruppe_ for actors whose `charakterId` is absent; _Kreatur (nicht unterstützt)_ for `art: "kreatur"`. Rule sets are _neu_ or _Version a → b_ by `(ref, version)` against `sephrastoRegelwerke`. A manifest answered with 304 short-circuits to "Alles aktuell".

### Rule sets and resolution

For each needed rule set the client fetches `url` and calls `XMLRuleImporter.updateAndSyncPacks` with a `File` named after `name`, never `importAndCreatePacks`, which creates another compendium folder on every call. If two rule sets share a name, the pack id gets a suffix from the first characters of `ref`. The resulting pack ids are added without duplicates to `fertigkeitenPacks`, `talentePacks`, `vorteilePacks`, `waffenPacks`, `manoeverPacks` and `waffeneigenschaftenPacks`, and never to `abgeleiteteWertePacks`, because that would change derived-value formulas for the whole world; the summary points this out. Order is fixed: rule sets, settings, characters.

`findItemInCompendium` accepts an optional ordered pack list. For a character on rule set R the order is R's packs, then the configured settings. Without this, every character in a mixed group would resolve against the first listed rule set.

A house-rule pack contains every base spell but without Pre-Effekte, because the rule importer does not generate them. When a `zauber`, `liturgie` or `anrufung` resolves to an item without `system.preEffects`, the same-named item in the system packs (`Ilaris.zauberspruche-und-rituale`, `Ilaris.liturgien-und-mirakel`, `Ilaris.zaubertricks-advanced`) supplies them for the actor item only. Alternative considered: copying Pre-Effekte into the house-rule pack; rejected because the copy would go stale. `preEffects` joins `CompendiumUpdater.FOUNDRY_ONLY_PROPERTIES` so Pre-Effekte a GM maintains on a house-rule item survive a version bump.

### Parts and play state

The update dialog offers four parts, remembered per root folder in `updateAuswahl`:

| Part                  | Effect                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Werte und Fähigkeiten | attributes, bought energy, all rule-derived items (today's sync core)                                                  |
| Ausrüstung            | weapons and armour from the XML (`skipInventoryItems = false`); other items always stay                                |
| Notizen               | `system.notes` and Eigenheiten                                                                                         |
| Portrait und Token    | only when the manifest names the file, its ETag changed, and the current image is empty or still the sync's own upload |

No part ever writes `system.gesundheit.wunden`, `system.gesundheit.erschoepfung`, `system.schips.schips_stern`, `system.abgeleitete.asp_stern`, `kap_stern`, `gup_stern` or the current GuP `value`. `createActorUpdatesFromXml` today sets `energien.gup.value = max`; it will write only `max` and cap `value` at the new maximum.

### Folders and images

The root folder is named after `manifest.gruppe` (editable on import). Each `ordner` path becomes a folder chain below it. [CONST.FOLDER_MAX_DEPTH](https://foundryvtt.com/api/v14/variables/CONST.FOLDER_MAX_DEPTH.html) is 4 and the root uses one level; deeper segments are joined with " / " into the deepest allowed folder and listed in the summary. On update an actor moves only if it still sits where the sync last put it (`flags.ilaris.sephrasto.ordner`). Nothing is deleted: removed characters and emptied folders are reported.

Images are uploaded with [FilePicker.upload](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html) to `worlds/<world>/sephrasto/<charakterId>-portrait.webp` and `-token.webp`; stable names make a re-upload an overwrite. The directory is created with `FilePicker.createDirectory` when missing. `img` and `prototypeToken.texture.src` are set with a cache-busting query of the ETag. A `null` in the manifest never clears an image.

### Rule-updater fixes

1. A Vorteil with `sephrastoScript` is updated in place instead of deleted and recreated, keeping `_id`, `img`, `folder`, `flags` and `ownership`; the existing effect replacement below it stays.
2. Only items with `flags.ilaris.ruleImport` are deleted when absent from the XML; unflagged leftovers are reported.
3. `findMatchingPacks` matches the exact expected pack names instead of substrings.
4. A rename on the Sephrasto side remains delete plus create, because the name is the key; documented.

### UI

The header button "Import Charakter XML" becomes one button "Sephrasto" with a small menu. The root folder header gets a hover icon and a context-menu entry through the `get{Document}ContextOptions` hook family ([docs](https://foundryvtt.com/api/v14/functions/hookEvents.getDocumentContextOptions.html)); the exact hook name for folders in the actor directory is verified at apply time, with the `renderActorDirectory` DOM approach already used for the per-actor icon as fallback. Dialogs are `HandlebarsApplicationMixin(ApplicationV2)` applications with templates in `scripts/importer/sephrasto-web/templates/`, native controls and scoped styles. One summary dialog closes every run; progress uses the existing overlay.

## API Surface

(a) Foundry classes used: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Folder](https://foundryvtt.com/api/v14/classes/foundry.documents.Folder.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [FilePicker](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html), [User](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) with [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html), [ActorDirectory](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.tabs.ActorDirectory.html), [Notifications](https://foundryvtt.com/api/v14/classes/foundry.applications.ui.Notifications.html). Constants: `CONST.FOLDER_MAX_DEPTH`, `CONST.USER_PERMISSIONS`.

(b) Hooks listened to: `init` (register the hidden setting), `renderActorDirectory(application, element, context, options)` (existing listener; signature re-verified at apply time), `getFolderContextOptions(application, menuItems)` per the documented `get{Document}ContextOptions(application: ApplicationV2, menuItems: ContextMenuEntry[])` signature. No hooks are triggered.

(c) `foundry.utils` helpers: `deepClone`, `mergeObject` and `getProperty`/`setProperty` for update payloads and flag reads; `randomID` is not needed because ids come from the manifest. The community wiki is checked at apply time for a fetch or ETag helper before `client.js` wraps `fetch` itself.

## Testing Strategy

- Pure-function Jest suites (no Foundry stubs): `manifest.spec.js`, `diff.spec.js`, `folders.spec.js` (path and depth logic), `images.spec.js` (decision rule), `parts.spec.js`.
- `jest.mock`/global-stub suites following the existing `_spec` patterns: `client.spec.js` (mocked `fetch`: 200 with ETag, 304, 404, 429 with `Retry-After`, network error), `sync.spec.js` (order rule sets → settings → characters, pack wiring, owner gating with stubbed `game.user.can` and `testUserPermission`, missing rule-set version, individual XML links and adoption), importer specs for play-state preservation, pack-ordered resolution and Pre-Effekt inheritance, and `compendium-updater.spec.js` for the four updater fixes.
- E2E: update the button locator in `e2e-016-xml-import`; add `e2e-035-sephrasto-web-sync` with Playwright `page.route` serving a fixture manifest, XML, WebP and rule XML. Flows: GM import, unchanged second run, changed third run with folder move, wounds preserved, owner update as a player without `FILES_UPLOAD`, linking a second actor to an XML download link by that player.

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

## Migration Plan

No data migration. Ship behind no flag: nothing changes until a link is pasted, apart from the listed fixes. Rollback is a code revert; folders, actors, compendiums, flags and uploaded images are ordinary world data and stay usable.

## Open Questions

- Does `CompendiumCollection.createCompendium` admit Assistant GMs in v14? Decides whether the group import gate is `isGM` or full GM only.
- Exact folder context-menu hook name in the v14 actor directory.
- Should the group update offer to re-sync all characters of a bumped rule set even when their `aktualisiert_am` is unchanged? The design says yes (they compute against new rules); confirm with maintainers in #522.
