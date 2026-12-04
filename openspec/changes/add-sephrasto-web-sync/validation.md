# Validation

Date: 2026-12-04 (first record 2026-12-03)
Branch: claude/project-thread-gmv6dn
Base: develop / origin/develop merged at ad2117e (merge commit 85fb190)

## Automated checks

- npm ci: passed before tests; no dependency changes.
- npm test (Jest, silent): 57 suites, 855 tests passed. Of these, 223 tests in 9 suites cover `scripts/importer/sephrasto-web/` (58 of them the creature mapping in `kreatur.spec.js`), and 4 suites cover the importer and rule-updater changes.
- npm run lint: passed without findings. Prettier check on the changed docs, OpenSpec files, importer sources, the tutorial page and the E2E case: passed.
- openspec validate add-sephrasto-web-sync --strict: valid.
- npm run pack-all: all 15 packs compiled; the tutorial page template was merged into its journal source. Run again after the creature section was added to the tutorial; only the journal source changed.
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

Left on staging: images on four characters of the test collection, one character in the subfolder "Reiterei/Späher", the creature "Sumpfkrokodil (Foundry-Test)" in "Kreaturen/Sumpf", the collection "Foundry-Sync-Test (Krokodil)" and the house rules "Krokodil" at version 2.

## Creature import (2026-12-04, tasks 9.x)

- Foundry API (task 9.6), read from the installed 14.363 source (`common/abstract/document.mjs`): `Document.create(data, operation)` accepts embedded `items` and keeps their order; `createEmbeddedDocuments(embeddedName, data, operation)` and `deleteEmbeddedDocuments(embeddedName, ids, operation)` are used as documented. The update payload uses dotted keys only, so no `foundry.utils` helper is needed.
- Finding in Foundry 14.363: `createEmbeddedDocuments` with a batch does not keep the order of the batch (eight items A to H came back as A, C, B, D, F, E, G, H, also after a reload). The update therefore creates the items one request at a time; `sync.spec.js` asserts the order, and the design records the reason.
- Against staging: the update dialog of the test group lists "6 Charaktere, 3 Kreaturen" with the creature rows marked "Kreatur". The Wolf and the demon Gna-Rishaj-Tumar are created with their values, attacks, traits and Vorteile; nothing is reported as missing. The demon's supernatural skill "Dämonisch" (16) arrives as a non-profane free talent with its three spells, which the sheet shows at 16.
- A creature created on staging for this test (all parts of the format, portrait and token, subfolder "Kreaturen/Sumpf") is imported into the matching folder with both images; the summary lists its house-rule trait and one unknown Vorteil as not found. After a change on staging (WS, AsP, one attack removed, new description) the update takes two requests, keeps two wounds and an item added in Foundry, and caps the current AsP at the new maximum.
- Owner update of that creature as a player: the dialog offers "Werte und Fähigkeiten" and "Portrait und Token" only, and the update takes two requests. A linked creature shows no manual XML control.
- Mutation check: removing the guard that lets a creature proceed when a rule set failed was not caught at first (the creature's key is the base rules); the test "imports a creature even when the base rules could not be imported" was added and fails without the guard.
- No console errors.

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
- Which role `CompendiumCollection.createCompendium` requires: a full GM creates the rule packs; an Assistant GM was not tried. A refused creation is reported per rule set and does not abort the run.
- `breaking-changes-14.3.hbs` does not exist yet. The release workflow generates it for the version in `system.json`, which still says 14.1.0, so the "Wichtige Änderungen" dialog for 14.3 was checked through the parser output, not as a rendered dialog.

## Found outside this change

- The existing tutorial journals have ids that are not valid Foundry ids (`kurzimport001`, `hausregel001`, `kurzitems001`, `kurzkampf001`, `kurzweltein001`; Foundry requires 16 alphanumeric characters). Foundry loads them with `id` and `uuid` `null`, their `@UUID` links are rendered without `data-uuid`, and a click on such a link opens nothing (checked in Foundry 14.363 next to the new journal's link, which opens). This affects the tutorial links in the changelog dialog and the chat announcement of 14.0. Not changed here: new ids change the journals' UUIDs and the links that point at them, which is the maintainers' call.
- `announceMajorRelease` posts the chat message once per major version. A minor release such as 14.3 shows its tutorial link in the dialog only.

## Self-review

Decision: PASS_WITH_NOTES (author's review; the independent review of task 8.4 is open)

Reviewed every delta requirement against the implementation and brought proposal, design and specs in line where the implementation deviates. Findings fixed during the review:

- A dialog closed with "Abbrechen" resolved to the action name, which the flows would have treated as a pasted link or a confirmed choice. Confirm buttons now return objects, and everything else counts as cancelled.
- The importer's progress overlay set its text as HTML. The sync uses its own overlay that sets text only; notifications are sent with `clean: true`; names appear in templates through escaped expressions and in dialog titles only.
- The old rule updater exempted Kampfstile from the scripted-Vorteil rule by a field the converter does not write (`system.kategorie` instead of `system.gruppe`). Both are read now.

Notes for the reviewer:

- Deviations from the reviewed proposal are listed in the last notes of `proposal.md`.
- The changelog entry sits under a new heading `### v14.3`, because 14.2 ships without this change; `system.json` still says 14.1.0. Version and heading are the maintainers' call at release.
- Rule packs created before this change carry no rule-import flag. Their entries that are missing from a newer XML are reported as kept instead of deleted.
- Creature import, first planned as follow-up issue #532, is part of this change (task group 9); the pull request closes the issue.
- The screenshots in the tutorial show invented characters on a local instance; they contain no data from sephrasto.de.

Implementation is committed and pushed on the branch; the OpenSpec change stays active until the open tasks are done.
