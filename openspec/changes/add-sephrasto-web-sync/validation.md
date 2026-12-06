# Validation

Date: 2026-12-05 (first record 2026-12-03)
Branch: claude/project-thread-gmv6dn
Base: develop / origin/develop merged at d08e4bb, the 14.2 release (earlier merge at ad2117e)

## Automated checks

- npm ci: passed before tests; no dependency changes.
- npm test (Jest, silent): 135 suites, 2,000 tests passed on the state after the second review (2026-12-06). Of these, 364 tests in 13 suites cover `scripts/importer/sephrasto-web/`. (131 suites and 1,924 tests after the merge of the 14.2 release, 132 and 1,967 after task group 12.) Before the merge the branch had 58 suites and 942 tests; the rest came with `develop`.
- npm run lint: passed without findings. Prettier check on the changed docs, OpenSpec files, importer sources, the tutorial page and the E2E case: passed.
- openspec validate add-sephrasto-web-sync --strict: valid.
- npm run pack-all: all 15 packs compiled; the tutorial page template was merged into its journal source. Run again after the creature section was added to the tutorial; only the journal source changed. Run once more after the review corrected the tutorial text.
- Changelog pattern: `parseReleaseMetadata(CHANGELOG.md, '14.3.0')` returns `hasBreakingChanges: true`, `importRequired: false` and the tutorial UUID; the generated dialog content keeps the inline journal link. `14.1.0` still parses as before.

## Run inside Foundry (2026-12-04)

Environment: Foundry 14.363 installed with `foundry-dev`, E2E baseline world `ilaris-e2e-world-v14363-r1` (checksum verified), headless Chromium without canvas. The Foundry licence agreement was signed for this run with the maintainer's approval.

- E2E-035 (sephrasto.de group sync, GM and player, with one creature since task 9.7) and E2E-016 (XML import): both pass on the final state of the branch (2 passed, 30.1 s, world reset before the run).
- The first run of E2E-035 failed and uncovered a defect: an imported actor kept `…/kreaturentypen/humanoid.png` instead of its portrait, because the image the system gives a new actor counted as an image someone had chosen. Fixed in `images.js`; the unit test was written first and failed before the fix.
- The second failure was in the test only: the player's actor sat inside collapsed folders. The case now expands the folders (`revealActor`).
- Run against the real server code: a local instance of sephrasto-web (backend and frontend from the repository, own database) with an account, three characters with portraits and tokens, a group with a sync link and an XML download link. The browser's requests to sephrasto.de were redirected to that instance; no request reached sephrasto.de. Import (three actors, six images uploaded into the world), an update after a change on the server ("aktualisiert" detected for exactly that character), the owner dialog as a player without upload permission (image part disabled with the hint) and the link dialog all behaved as specified. The player dialogs were opened and cancelled there; the player's update itself is covered by E2E-035.
- Two display defects seen on the screenshots and fixed: the character table in the group dialog was unreadable (the system's global `tr` backgrounds under light text; reset for the dialog's table), and a group without house rules was announced with "0 Hausregelwerke" (omitted now; unit test first).
- Tutorial journal: opens from the compendium, all twelve images load, text boxes are readable in the dark theme. A chat message with `@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.sephrastosync001]` opens the journal on click.

## Run against staging.sephrasto.de (2026-12-04)

A group sync link provided by the maintainer, used from Foundry 14.363 in a real browser session (no route interception; the link itself is not recorded here). The group has six characters, two creatures and the base rules; no images, no house rules, no subfolders. About twenty GET requests reached staging in total, none with cookies.

- Transport: the manifest answers with `access-control-allow-origin: *` and exposes `ETag`; the conditional request with `If-None-Match` (which needs a CORS preflight) returns 304. Schema version 5.
- Import as GM: the preview lists the six characters as "neu" and the two creatures as not supported. Confirming creates the linked folder and six actors with seven requests (manifest and six XML files) in about three seconds. Attribute values and the counts of Fertigkeiten, Talente, Vorteile, Eigenheiten, weapons and armour of every actor match the XML files received. Nothing was reported as missing from the compendiums.
- Unchanged run: one conditional request, 304, "Alles aktuell" with "Trotzdem anzeigen".
- Changed run (simulated): one actor's stored `aktualisiert_am` and the folder's manifest ETag were set to old values, its KK to 99 and its wounds to 2. The update dialog marks exactly that character as "aktualisiert — Charakter geändert" and preselects only it; the run fetches the manifest and that one XML, restores KK from staging, keeps the wounds and stores the new ETag.
- Owner update as a player (role Player, no upload and no create permission): no import button and no folder icon; the update icon appears only on the owned actor. The dialog shows the image part disabled with the permission hint. The update fetches the manifest and one XML, restores a changed attribute and keeps the exhaustion.
- Errors and link forms: a token that does not exist gives "Link ungültig oder widerrufen." in the link dialog (404). The ZIP form of the link, pasted for the already imported group, opens that group's update instead of a second import.
- Base rules option: "Auch die Ilaris-Grundregeln als Welt-Kompendien importieren" fetches `regeln/ilaris.xml` from staging and creates ten world compendiums with 1,702 entries in about two seconds; the pack settings gain the new packs, `abgeleiteteWertePacks` stays empty, and the summary says so and asks for a reload.
- No console errors in any of these runs.

## Second run against staging.sephrasto.de with a test account (2026-12-04)

The maintainer provided a staging account, so the server side could be changed between the runs (through the staging API, 47 requests in total, plus the requests Foundry made). The credentials are environment variables of the test environment and are recorded nowhere. Same Foundry 14.363 world, real browser session, no route interception.

- Images: portrait and token uploaded on staging for two characters, a portrait only for two more. The group update marks exactly those characters ("Portrait geändert", "Token geändert"), stores the files under `worlds/<world>/sephrasto/` and sets the actor and prototype-token images. A portrait replaced on staging arrives with a new cache key. A portrait chosen in Foundry is kept.
- A real change on the server (an attribute raised, later restored) is detected as "Charakter geändert" for that character only; the run fetches the manifest and that one XML and keeps wounds and exhaustion.
- A member moved into a subfolder of the collection on staging: the actor moves to the matching Foundry folder, which is created on the way.
- Owner update as a player: without upload permission the image part is disabled with the hint and the values are updated; with upload permission but without "browse files" the portrait is uploaded.
- Individual XML link (`…/links/{token}`): linked to an existing actor through the dialog, updated after a change on staging, a revoked link answers "Link ungültig oder widerrufen." and leaves the actor untouched, and unlinking removes the link. No images and no rule import on this path.
- A second collection with a house-rule set and subfolders: the rule set is imported as ten world compendiums, the pack settings gain them after the system packs, and the characters land in their subfolders. After a new version of the rule set on staging, the update shows "Regelwerk geändert", updates the packs and records version 2.
- No console errors in any of these runs.

Three defects found in this run, each fixed with a unit test that failed first (commit 0523f5a):

- Moving a member inside a collection does not change its `aktualisiert_am`, so the update listed it as unchanged and never moved the actor. The folder is compared on its own now.
- An actor without an image whose ETag was already recorded (an image chosen in Foundry and removed again) never got the image back.
- An owner with `FILES_UPLOAD` but without `FILES_BROWSE` failed on the folder creation, which Foundry treats as a file-browser action. The owner uploads into the folder a group run leaves behind, and a group run creates it even when it uploads nothing.

Left on staging: images on four characters of the test collection, one character in the subfolder "Reiterei/Späher", the creature "Sumpfkrokodil (Foundry-Test)" in "Kreaturen/Sumpf", the collection "Foundry-Sync-Test (Krokodil)" and the house rules "Krokodil" (at version 4 with test entries after the independent review, and with a regenerated sync link), and the collection "Foundry-Sync-Test (Seefahrt)" with a sync link.

## Creature import (2026-12-04, tasks 9.x)

- Foundry API (task 9.6), read from the installed 14.363 source (`common/abstract/document.mjs`): `Document.create(data, operation)` accepts embedded `items` and keeps their order; `createEmbeddedDocuments(embeddedName, data, operation)` and `deleteEmbeddedDocuments(embeddedName, ids, operation)` are used as documented. The update payload uses dotted keys only, so no `foundry.utils` helper is needed.
- Finding in Foundry 14.363: `createEmbeddedDocuments` with a batch does not keep the order of the batch (eight items A to H came back as A, C, B, D, F, E, G, H, also after a reload). The update therefore creates the items one request at a time; `sync.spec.js` asserts the order, and the design records the reason.
- Against staging: the update dialog of the test group lists "6 Charaktere, 3 Kreaturen" with the creature rows marked "Kreatur". The Wolf and the demon Gna-Rishaj-Tumar are created with their values, attacks, traits and Vorteile; nothing is reported as missing. The demon's supernatural skill "Dämonisch" (16) arrives as a non-profane free talent with its three spells, which the sheet shows at 16.
- A creature created on staging for this test (all parts of the format, portrait and token, subfolder "Kreaturen/Sumpf") is imported into the matching folder with both images; the summary lists its house-rule trait and one unknown Vorteil as not found. After a change on staging (WS, AsP, one attack removed, new description) the update takes two requests, keeps two wounds and an item added in Foundry, and caps the current AsP at the new maximum.
- Owner update of that creature as a player: the dialog offers "Werte und Fähigkeiten" and "Portrait und Token" only, and the update takes two requests. A linked creature shows no manual XML control.
- Mutation check: removing the guard that lets a creature proceed when a rule set failed was not caught at first (the creature's key is the base rules); the test "imports a creature even when the base rules could not be imported" was added and fails without the guard.
- No console errors.

## Independent review (2026-12-04, task 8.4)

Three reviewers that had not seen the author's notes read commit 4f85d65 against `develop`, each with the repository's Reviewer role and one area. Every finding was checked by the author before it was acted on; findings that could not be reproduced were dropped.

Gate decisions on 4f85d65:

- Sync flow and permissions: BLOCK.
- Importer changes and house rules: BLOCK.
- Creature import: PASS_WITH_NOTES.

Blocking findings, all reproduced in Foundry 14.363 before the fix:

- A sync set current AsP, KaP and GuP to "bought minus bound" and so removed the energy that Vorteile such as Zauberer or Geweiht grant; a new character started below its maximum. Fixed in b082c92.
- An owner with `FILES_UPLOAD` and `FILES_BROWSE` could not upload images: the Foundry server lets only an Assistant GM or above create a directory. Fixed in 9cf326a.
- A rule set imported as a complete copy of the rule database listed every manoeuvre once per rule set in the attack dialog (three times with two rule sets), most copies without their modifiers, and eight Vorteile such as Glück lost their effects. Fixed by importing the house-rule file only (c82f144) and by listing a manoeuvre once per name (ed9b9df).
- A sync link that was revoked and created again on sephrasto.de, pasted into the import dialog, created the whole group a second time. Fixed in 4eeaa5c.

House-rule test in Foundry (two rule sets in one world, a new rule version, entries edited by the game master in the packs, the manual "Update Regeln XML" on a synced rule set) found, besides the above:

- An update of existing rule packs dropped every entry whose type had no pack yet, and a Vorteil whose script was removed kept the old script's effect (8814478).
- A rule set whose compendium could not be created was recorded as imported; a pack the game master had removed from a setting was wired again on every update; a group that was behind took the world's rule set back to the older version; a rule set adopted the packs of a manual import of the same name (c82f144).
- Foundry 14.363 ignores the folder named in `createCompendium`, so the folder of every rule import stayed empty. This defect is older than this change; the pack is moved after creation now (5bec4ac).

Further findings fixed: manifest ids and addresses were not checked (ids must be UUIDs, addresses on the manifest's server), the manifest ETag was stored while entries were still open (ending in "Alles aktuell"), a duplicated linked actor was dropped silently, an owner's update relied on a group address no folder carried, new actors lost their images when the image part was deselected, a character file could be applied to a creature actor, the request time limit did not cover the body (c82f144, 4eeaa5c), and the notes on creature files at the edge of the format (0e60471). Two claims of the changelog about the old importer were wrong and are removed (8f2e1d9). The fixes are listed as task group 10.

The fixes were made test-first: the unit test was written and failed before the change. The documentation changes are the exception.

Re-run on the fixed state (8a2f6ed):

- E2E-035 and E2E-016 pass on a reset world (2 passed, 30.9 s). E2E-035 serves the house-rule file and asserts that the complete rule database is never requested.
- Staging, house rules: the test collection with its house-rule set imports with seven requests in 2.8 s; the rule set creates two packs with three entries each instead of ten packs with the full database; the attack dialog lists 14 manoeuvres, 14 distinct; a character has all eleven Vorteile with their effects, among them one that only the system pack holds. The same-origin check accepts the staging manifest.
- Staging, new rule version (a Vorteil overridden without its script, a new weapon): the update shows "Version 3 → 4" and offers all three characters, creates the missing weapon pack and wires it, leaves a pack the game master had removed from a setting out, the pack entry has no script effect any more, the character's AsP are capped from 20 to the new maximum 16, wounds are kept, and the ETag is stored.
- Staging, player with upload and browse permission: the portrait is uploaded ("1 hochgeladen"), current AsP stay at 20 of 26, wounds are kept.
- Staging, regenerated link: the update under the old link answers "Link ungültig oder widerrufen." (404); pasting the new link shows the notice that the group is already in the world under another link, keeps the one folder and its three actors, and the next update answers 304 "Alles aktuell".
- No console errors.

Findings that are confirmed and not fixed here:

- Directory icons on other clients are stale until the directory renders again.
- The report of inherited Pre-Effekte is not shown by the manual rule dialogs.
- An Eigenheit reworded on sephrasto.de is added next to the old one.
- "Mit Kompendium-Vorteilen synchronisieren" on the hero sheet scans all packs; since task group 14 it asks the actor's own rule set first and takes another rule set's entry only for a name nobody else has.
- An owner whose client cannot read a rule pack sees the creature's entries reported as not found.
- A Vorteil changed by house rules whose script the converter cannot automate (`modifyRS`, `modifySchiP`, `modifyGuPBasis`) arrives without effect.
- Two rule sets that change the same manoeuvre: the pack configured last won for the whole world. Since task 12.1 a group-imported character reads only the packs of its own rule set; since task group 14 no other actor reads a house-rule pack at all.
- `<Remove>` markers of a house-rule file are not applied, so an entry the house rules remove is still found in the system packs. Since task group 14 the summary names them.
- The regenerated-link detection goes by server, group name and one linked member; two collections of the same name on one server that share a member would be taken for one.
- The link token travels with an exported actor (documented in the FAQ).

### Re-review of the fixes

A fourth reviewer without the author's notes read `4f85d65..8a2f6ed` against the server contract in sephrasto-web and the Foundry 14.363 source.

Gate decision: PASS_WITH_NOTES. The earlier blocking findings are fixed in their main paths, and the reviewer found no regression in the first import, the plain update, the owner update, the individual XML link or the manual rule import and update. It named seven findings at the edges of the new logic and asked for the first two before release. All seven were checked by the author; this is what was done (14e1f15, unit tests first, each failed before the change):

- A rule set that counts as incomplete was imported again from a group on an older version and recorded with that version. Fixed: only a manifest that names the recorded version repairs it.
- The regenerated-link detection accepted a manifest on any server that carried the group's name and one character id, both readable by every player; after the game master's confirmation the whole group pointed at that server. Fixed: the stored link and the pasted one must be on the same server.
- A first rule import that failed or was cut off left compendiums behind, and the next attempt took them for a manual rule import and built a second set under a suffixed name. Fixed: the registry keeps the rule set's name before the first compendium is created; such an entry has no version and counts as not imported.
- Foundry does not throw for a document it rejects as invalid, so such an entry was reported as created and the rule set as complete. Fixed for new entries (the returned documents are compared with what was asked for). A rejected update of an existing entry cannot be told from an update without changes and stays unreported.
- A run cut off after a link replacement left the folder on the old link and the actors on the new one. Fixed: folder and actors move at the start of the run, before any file is fetched. The actors are still written one request each, so a cut within those few requests remains possible.
- The ETag is stored although "Ausrüstung" or "Notizen" were switched off for a changed character. Not changed in code: tracking those parts would deny "Alles aktuell" for good to a game master who keeps equipment or notes in Foundry. The delta-spec scenario "Entry left out" is narrowed to what the comparison tracks, and a scenario states the behaviour.
- Incomplete base rules, which are imported only on request, switched the conditional request off for good. Fixed.

Notes of the re-review that stay open: the same-origin check compares with the pasted address while `fetch` follows redirects; the address of an individual XML link is fetched as stored when a game master updates that actor; an unknown supernatural skill whose list holds no known spell becomes a profane free talent without a report; a collection renamed on sephrasto.de before its link is regenerated is not recognised and would be imported a second time.

After these fixes: 942 unit tests pass, lint is clean, and E2E-035 and E2E-016 pass on a reset world (2 passed, 31.1 s). The fixes of 14e1f15 were not run against staging; they change decisions the unit tests reach, and the import path with a real rule file is covered by E2E-035. The fixes of 14e1f15 themselves have not been read by a reviewer.

## Maintainer feedback and merge of 14.2 (2026-12-05, task group 11)

The maintainer tried the import with a large collection and could not reach the dialog's buttons.

- Merge of `develop` at d08e4bb (14.2): five conflicts. `CHANGELOG.md` and `docs/einstellungen.md` keep both sides, `docs/hausregeln.md` takes develop's introduction. In the rule updater, `mergeItemData` keeps this change's options and develop's partial update of spells, liturgies and invocations, which now also sets the rule-import flag; this change's test of maintained Pre-Effekte asserts the partial update instead of a copied field. `system.json` says 14.2.0 now.
- Reproduced in Foundry 14.363 with a manifest of 120 entries: at 1366×768 and 1280×720 the dialog filled the window and the confirm button lay below it (y 761 of 768, y 713 of 720), with no way to scroll. After the fix the button sits at y 711 and y 663, the content scrolls, and at 1920×1080 the dialog is 929 px high instead of 1002.
- The new E2E test "Die Vorschau einer großen Sammlung behält ihre Knöpfe im Fenster" (120 entries, window 1280×720) fails with the old styles ("viewport ratio 0") and passes with the new ones. It also deselects all, picks three entries and checks the counter, and asserts that the preview requests nothing but the manifest.
- E2E-035 (both tests) and E2E-016 pass on a reset world after the merge (3 passed, 49.3 s).
- Select all: `select-all.spec.js` was written first and failed (module missing). Base rules: the tests "never imports the base rules", "resolves a base-rule character in the configured compendiums only" and "leaves the base rules to the compendiums of the system" failed before the change.
- What the removed base-rules option did was read from the code, not measured again: the copy was added to the pack settings, base-rule characters looked their items up in it first, and its manoeuvres replaced the system's by name. The loss of automation of a converted copy was measured on 2026-12-04 with complete house-rule copies (8 Vorteile without effects, 44 of 71 manoeuvres without modifiers).
- ZIP link: `normalizeManifestUrl` completes the ZIP address to the manifest address and only that is stored; no code path requests the ZIP. The completion of a pasted ZIP address is covered by the unit tests of `normalizeManifestUrl` only: E2E-035 pastes the manifest address, and the staging run of 2026-12-04 pasted the ZIP form for a group that existed already and saw its update open. (An earlier wording here claimed E2E and staging imports from the ZIP form; the second review found that false.)
- Tutorial: screenshots 02, 05, 06 and 09 retaken on the local instance (manifest row marked, new hint in the link dialog, "Alle auswählen" in both group dialogs); `npm run pack-all` regenerated the journal.
- Not run again on 2026-12-05: staging. The changes of this day are dialog layout, the removed option and texts.

## Selection per character and manoeuvres per rule set (2026-12-05, task group 12)

The system's main developer asked whether the manoeuvre list compares more than the name; the maintainer asked for the parts of an update per character.

- Manoeuvres: `manoever-packs.spec.js` got nine new tests that failed first (`manoeverPackIdsFor` missing, `loadConfiguredManoevers` ignoring the actor). Before the change the list compared names only and the pack configured last won for every actor; that was a known note of the review ("two rule sets that change the same manoeuvre").
- Selection: 31 tests were written before the code and failed (seven suites: `sync`, `diff`, `images`, `view`, `select-all`, `individual-link`, and the new `parts-form`). Four of them failed once more after the first implementation because their setup widened a selection by accident (notes added to the default); the setup was corrected, not the code.
- Unit suite after the change: 132 suites, 1,967 tests, all passing (337 in `scripts/importer/sephrasto-web/`). `npm run lint` and Prettier clean, `openspec validate add-sephrasto-web-sync --strict` valid, `npm run pack-all` compiles.
- Foundry 14.363, baseline world, E2E-035: a player remembers a selection without values (stored with the image part of the group, because the player may not upload) and finds it ticked again; the game master sees the highlighted control with the tooltip "Eigene Auswahl: Portrait und Token.", gives the creature a selection through the row control, widens the character's selection by the forced image option (row turns to "Auswahl geändert" and is selected), updates, and finds the values untouched, the portrait chosen in Foundry replaced, the creature's values untouched, the waiting mark cleared and "Alles aktuell" with a conditional request on the next click. E2E-035 (two tests) and E2E-016 pass (3 passed, 42.3 s). The case now finds the folder of its own group by name; it had clicked the first linked folder of the world and failed on a world that held another group.
- Combat dialogs with the actor passed to the manoeuvre list: E2E-001, 003, 009 and 017 pass. Their world holds no rule-set registry, so they show that nothing broke, not the new filter; that is shown by the unit tests of `manoeverPackIdsFor` and, since 2026-12-06, by tests that the two callers pass their actor. Three tests of `e2e-035-maneuver-pre-effects` (two Binden tests, Niederwerfen flow) fail in this environment; they fail the same way on the code before the manoeuvre change and wait for the target selection, which needs tokens on a scene (no GPU here).
- Large list: a group of 120 linked entries (20 characters, 100 creatures; imported in 166 s against local answers) at 1280×720. Update dialog 720 px high, confirm button at y 663 to 703, no horizontal overflow of the list, 120 row controls. The selection dialog (y 149 to 571) and the owner dialog (y 114 to 606) lie inside the window. After saving a selection for the 119th row the list is rendered again, the row is listed as "Auswahl geändert" and selected ("1 von 120 ausgewählt"), and the buttons stay where they were.
- Tutorial: screenshots 06, 09 and 11 retaken and 13 added on the local instance; the journal opens from the compendium with 13 images, none broken.
- Not run on 2026-12-05: staging. This task group was read by reviewers on 2026-12-06, see below.

## Second independent review (2026-12-06, task group 13)

The maintainer asked for an independent review again. Three fresh reviewers, each in a checkout of its own at `01f08f2`, read the four commits no reviewer had read (`14e1f15`, `0517a18`, `85c5005`, `01f08f2`) without being told what to expect: one the sync logic and stored state, one the dialogs and user-facing texts, one the manoeuvres, the rule importer and the test evidence. Verdicts: BLOCK, PASS_WITH_NOTES, PASS_WITH_NOTES. Every finding was checked against the code before it was acted on; none was rejected.

Confirmed and fixed, each with a test that failed first:

- **Owner update lost what the selection now covers** (found by two reviewers independently, nine proof tests by one of them, all red at `01f08f2`). An owner who unticked "Für diesen Charakter merken" on a selection without values kept the old values, and the group update answered "Alles aktuell" until the character changed again on sephrasto.de. The same hid an image after a dropped selection without images, after a failed upload, and cleared a mark the game master had set. The mark now stays or is set whenever the run brought less than the actor's parts cover.
- **Upload permission asked for images outside the selection**: an owner without `FILES_UPLOAD` got the hint and a waiting mark although the selection left the images out.
- **Mark on a removed actor** kept every later update unconditional. A clean run now records which actors the manifest no longer lists; their marks are ignored.
- **Two rule sets of one name** (regression of `14e1f15`): when the first import failed before a compendium existed, the second took the same name in the same run and both ended in the same compendiums.
- **Trimmed entry names**: an entry whose name carries edge white space was created but reported as rejected (Foundry trims the stored name; read in `common/data/fields.mjs` of 14.363). Affects the plain rule import too.
- **Enter cancelled every sync dialog** (older than the four commits): Enter in the link field or the folder name pressed "Abbrechen", the first submit button of the form. Enter on a row tick box would have started the run after that fix, so it is kept from submitting.
- **Names rendered as markup in notifications** (older than the four commits): Foundry's cleaning keeps images, links and styles, so a character name could show a full-window image and a foreign link in the game master's client. No script ran. Messages are escaped now.
- **Group default lost the image part** when a game master without `FILES_UPLOAD` ran an update with the locked box.
- **Row re-ticked and focus lost** after a row's selection was saved; **nothing happened** for the control of an actor deleted meanwhile.
- **Newer, incomplete rule set shown as "vorhanden"**; the dialog now says that a group with that version repairs it.
- Texts: the FAQ's "Alles aktuell" and "Nichts wird gelöscht" entries and two tutorial sentences ("Alle auswählen", the symbol per row) did not match the code.

Test gaps closed (mutations that survived at `01f08f2` and are caught now): the actor passed by `combat-item.js` and `angriff.js`, the creature flag as the import writes it, rejected entries of a pack for a new entry type, entries of the same name, and for the selection: the owner path of "applied selection counts as up to date", the mark cleared by a complete owner run, a selection stored wider, the dialog's parts in the run that drops a selection, the image part of an owner without upload permission, the selection read when the run starts, and a forced option without the image part. Ten mutations of the new code were run against the new tests; all were caught.

False or stale statements in this file that the review found are corrected in place: the ZIP-form claim, the count of manoeuvre tests, the suite totals, and what the combat E2E cases show.

Evidence after the fixes:

- Unit suite: 135 suites, 2,000 tests, all passing. `npm run lint` clean, Prettier clean, `openspec validate add-sephrasto-web-sync --strict` valid, `npm run pack-all` compiles.
- Foundry 14.363, reset baseline world: E2E-035 (two tests) and E2E-016 pass. E2E-035 now confirms the link dialog with Enter, presses Enter on a row tick box (dialog stays, nothing imported; the step fails without the guard, checked by removing it), unticks a row before its selection is changed and finds it unticked afterwards with the focus on the row's control.
- The reviewer for the dialogs ran the real dialogs with Foundry's own client code and styles in a headless browser against a stubbed world: 150 rows at 1280×720 keep the buttons at y 663 to 703 and scroll; also at 1024×600 with 85-character names. The layout was not changed by the fixes.

Left as it is, on purpose:

- A group-linked character adopted without values has no recorded rule set and reads every manoeuvre pack until its values are taken over; a world in which the game master removed the system's manoeuvre pack from the setting gives base-rule characters an empty list. Both follow from the specified rule.
- A leftover registry entry of the removed base-rules option (worlds that ran a development build) still lets that copy override the system's manoeuvres for base-rule characters.
- "auch wenn das Bild in Foundry geändert wurde" is part of the group default: once ticked in a group update it is preselected in later updates and owner dialogs.
- `dialogs.js` itself has no unit test; its wiring is covered by `dialog-wiring.spec.js`, `parts-form.spec.js`, `select-all.spec.js` and E2E-035.
- Not run on staging at that point (the fixes change bookkeeping of flags, dialog wiring and texts, not requests); the staging run of task group 14 covers them.

## Third independent review and staging run with house rules (2026-12-06, task group 14)

The maintainer asked for another independent review, a test against staging with house rules, and a check of what happens to characters that are not in the sync link when house rules arrive. Three fresh reviewers, each in a checkout of its own at `e88224f`, read the code without being told what to expect: one the fixes of `db21041`, one the effect of a house-rule import on every other actor of the world, one the house-rule import path end to end with the real rule importer and the system packs. Verdicts: PASS_WITH_NOTES, BLOCK, PASS_WITH_NOTES. Every finding was checked against the code before it was acted on.

### Staging, before the fixes

World: the reset E2E baseline with seven actors outside every group (three sample heroes, a compendium creature, two XML imports, one actor with an individual link), the base-rules collection "Löwengarde" (6 characters, 2 creatures; 16 requests) and the collection "Foundry-Sync-Test (Krokodil)" with house rules (3 characters; 7 requests, only `hausregeln.xml`). The house rules were then raised to version 5 on staging with test entries: a changed manoeuvre "Wuchtschlag", a new manoeuvre, "Kopflastig" without script, changed "Zweihänder", "Hiebwaffen" and "Abgehärtet I". Group update: 5 requests.

- Stored data of every outside actor and of the base-rule group (sources, derived values, item data, applied effects) stayed identical after version 4 and after version 5, also after a reload. A manual XML sync of an outside character kept the system's "Zauberer I" with its effect.
- But at runtime the outside actors changed: their attack dialogs listed the new house-rule manoeuvre and took "Wuchtschlag" from the house-rule pack, for sample heroes, XML imports, the individually linked actor and every creature, including the creatures of the base-rule group. The reviewer of other actors found the same for weapon properties (a group update put the house-rule entry into the global cache of the running session) and showed that the pack order decides in opposite directions in different readers and is rewritten by any save of the settings dialog. Saving the settings put the world packs first (checked on staging).

### Confirmed and fixed, each with a test that failed first

- **House rules reach actors outside their group** (BLOCK). Manoeuvre lists, the weapon-property cache, the importer's lookup by name, "Sync Items" and the talent options of the skill dialog now split the configured packs by the rule-set registry (`rule-scope.js`) instead of by list position. Shared packs are no longer de-duplicated by name, which also undoes a regression for worlds with a hand-wired manual rule import.
- **A manoeuvre with an attack and a defence entry** (split from "AT -4 oder VT -4") kept only the defence entry.
- **"Alle auswählen"** also ticked rows that adopt an existing actor by name.
- **Group run cleared a waiting mark** it could not settle (failed upload, game master without the upload permission, an actor waiting for the forced group default).
- **A creature was marked as waiting** for "Ausrüstung" or "Notizen" (regression of `db21041`).
- **An incomplete rule set of a removed actor** kept every update unconditional.
- **Pack settings written after the registry**: a failed write left the packs unwired for good. They are wired first now.
- **House-rule spells kept only the Pre-Effekte** of the system's spell, not magic resistance, ballistic attack, zone, concentration and spell modifications (151 system spells have such fields).
- **House-rule manoeuvres lost their automation** (54 of 63 converted base manoeuvres differ from the system's), and a probe changed by a new version never reached the modifications. Their automation is aligned after each import (`manoever-automation.js`).
- **Sephrasto categories**: Vorteile of categories 8 and 9 landed in the wrong group (Tiergeister counted as Paktierer traditions and the reverse), a rule of category 6 in a group no dialog lists.
- **Silent elements**: settings, free skills, species, removed entries and rules or talents of other categories vanished without a word; the summary names them now. A `<Remove>` followed by the same element counts as a rewrite (found on staging: the server writes a changed base talent that way).
- Docs and tutorial: what house rules mean for the rest of the world.

### Staging, after the fixes

Fresh world, same outside actors, the same two collections (16 and 7 requests), house rules at version 5:

- Every outside actor and every character of the base-rule group: identical stored data and identical manoeuvre lists before and after the house rules. "Wuchtschlag" and "Entwaffnen" come from `Ilaris.manover` with their full modifiers, the new house-rule manoeuvre is not offered, "Kopflastig" comes from `Ilaris.waffeneigenschaften`.
- The two characters of the Krokodil rule set get "Wuchtschlag" from `world.krokodil-manoever` with the system's automation (attack and damage, input up to 8), the new manoeuvre, and "Kopflastig" from the house rules.
- With the pack settings rewritten world-first, as the settings dialog saves them, all of the above stays the same. A manual XML sync of the two outside XML characters keeps every system entry; the character built with Krokodil rules finds "Tiergeist (Krokodil)", which only the house rules hold.
- The summary named the house rules' removed entries; after the fix, a removed-and-rewritten talent is no longer counted.

Evidence:

- Unit suite: 139 suites, 2,074 tests, all passing; `npm run pack-all` compiles. Lint clean, Prettier clean, `openspec validate add-sephrasto-web-sync --strict` valid.
- Foundry 14.363, reset baseline world: E2E-035 (two tests) and E2E-016 pass, and so do the combat dialog cases E2E-001, 003, 009 and 017 (18 tests), which read the manoeuvre lists through the changed code.

Left as it is, on purpose:

- A house-rule spell or manoeuvre whose automation field is at the data-model default cannot be told from one a game master switched off; it gets the system's.
- A converted Vorteil still carries only the effects the converter can generate (17 system Vorteile have more).
- The reviewer's note that "Alles aktuell" can hide a changed portrait after a selection without images is dropped under a default without images: no run under that default could bring it.
- `<Remove>` is reported, not applied; the house-rule pack still has no way to hide a system entry.

## Test-first evidence

- Importer fixes (task group 2): the play-state and GuP suite (6 of 6 tests) and the rule-updater suite (7 of 7 tests) were run against the unchanged code and failed before the fix. The suites for the dialog-free cores and the pack-ordered resolution were written with their implementation.
- Sync feature (task group 4): the suites for the pure modules (`manifest`, `client`, `diff`, `folders`, `images`) and for `sync.js` were written together with the modules, not strictly before them. To make up for it, six mutations were applied to the finished `sync.js` (wiring `abgeleiteteWertePacks`, skipping the rule-set check in the owner update, storing the manifest ETag after a run with errors, switching the image part on for an owner without upload permission, keeping the individual XML link when a group adopts an actor, moving an actor the game master had moved by hand); five were caught by a failing test. The surviving one is the image part: the image decision itself already returns "no permission" for that case, so the behaviour does not change.
- Fixes of 2026-12-04: the placeholder-image test and the "no house-rule sets" test failed before their fixes, and so did the tests of the three fixes found in the second staging run.
- Creature import (task group 9): `kreatur.spec.js` and the new cases in `manifest.spec.js`, `diff.spec.js` and `images.spec.js` were written first and failed before the implementation; the creature cases in `sync.spec.js` were written with the code.

## Not verified

- The rate-limit answer (429) was not provoked against staging; it is covered by unit tests only.
- Creature files in the wild: the mapping was checked against the two creatures of the test group, one synthetic creature and the patterns found in the 236 bundled creatures of sephrasto-web. Section entries (`abschnitte.eintraege`) are empty in all bundled creatures, so their mapping is covered by the synthetic fixture only. A creature whose image belongs to another account could not be given images on staging.
- A player whose ownership is granted while they are logged in did not see the creature's folder within ten seconds in E2E; the case grants ownership before the player joins. This is Foundry's directory refresh, not part of this change.
- `hooks.js` and `dialogs.js` have no unit tests; they are covered by E2E-035 and the run above.
- Which role `CompendiumCollection.createCompendium` requires: a full GM creates the rule packs; an Assistant GM was not tried. A refused creation fails that rule set, which is then not recorded and tried again on the next update; the run goes on.
- The failure paths of a rule import (a refused pack, failed entries, a deleted pack) and the older `gruppen-link` form were not provoked against staging; they are covered by unit tests only.
- `breaking-changes-14.3.hbs` does not exist yet. The release workflow generates it for the version in `system.json`, which says 14.2.0, so the "Wichtige Änderungen" dialog for 14.3 was checked through the parser output, not as a rendered dialog.

## Found outside this change

- Partly fixed by 14.2, which gave the import and house-rule journals valid ids; `kurzitems001`, `kurzkampf001`, `kurzweltein001` and others still have short ids. As found on 2026-12-04: the existing tutorial journals have ids that are not valid Foundry ids (`kurzimport001`, `hausregel001`, `kurzitems001`, `kurzkampf001`, `kurzweltein001`; Foundry requires 16 alphanumeric characters). Foundry loads them with `id` and `uuid` `null`, their `@UUID` links are rendered without `data-uuid`, and a click on such a link opens nothing (checked in Foundry 14.363 next to the new journal's link, which opens). This affects the tutorial links in the changelog dialog and the chat announcement of 14.0. Not changed here: new ids change the journals' UUIDs and the links that point at them, which is the maintainers' call.
- `announceMajorRelease` posts the chat message once per major version. A minor release such as 14.3 shows its tutorial link in the dialog only.

## Self-review

Decision: PASS_WITH_NOTES (author's review of 2026-12-03; the independent review of task 8.4 is recorded above and found defects this review missed)

Reviewed every delta requirement against the implementation and brought proposal, design and specs in line where the implementation deviates. Findings fixed during the review:

- A dialog closed with "Abbrechen" resolved to the action name, which the flows would have treated as a pasted link or a confirmed choice. Confirm buttons now return objects, and everything else counts as cancelled.
- The importer's progress overlay set its text as HTML. The sync uses its own overlay that sets text only; notifications are sent with `clean: true`; names appear in templates through escaped expressions and in dialog titles only.
- The old rule updater exempted Kampfstile from the scripted-Vorteil rule by a field the converter does not write (`system.kategorie` instead of `system.gruppe`). Both are read now.

Notes for the reviewer:

- Deviations from the reviewed proposal are listed in the last notes of `proposal.md`.
- The changelog entry sits under a new heading `### v14.3`, because 14.2 ships without this change; `system.json` says 14.2.0. Version and heading are the maintainers' call at release.
- Rule packs created before this change carry no rule-import flag. Their entries that are missing from a newer XML are reported as kept instead of deleted.
- House rules are imported as an overlay (the house-rule file only) since the independent review. The issue planned a complete copy per rule set; the maintainer chose the overlay on 2026-12-04.
- Creature import, first planned as follow-up issue #532, is part of this change (task group 9); the pull request closes the issue.
- The screenshots in the tutorial show invented characters on a local instance; they contain no data from sephrasto.de.

Implementation is committed and pushed on the branch; the OpenSpec change stays active until the open tasks are done.
