# Validation

Date: 2026-12-04 (first record 2026-12-03)
Branch: claude/project-thread-gmv6dn
Base: develop / origin/develop merged at ad2117e (merge commit 85fb190)

## Automated checks

- npm ci: passed before tests; no dependency changes.
- npm test (Jest, silent): 56 suites, 765 tests passed. Of these, 133 tests in 8 suites cover `scripts/importer/sephrasto-web/`, and 4 suites cover the importer and rule-updater changes.
- npm run lint: passed without findings. Prettier check on the changed docs, OpenSpec files, importer sources, the tutorial page and the E2E case: passed.
- openspec validate add-sephrasto-web-sync --strict: valid.
- npm run pack-all: all 15 packs compiled; the tutorial page template was merged into its journal source.
- Changelog pattern: `parseReleaseMetadata(CHANGELOG.md, '14.3.0')` returns `hasBreakingChanges: true`, `importRequired: false` and the tutorial UUID; the generated dialog content keeps the inline journal link. `14.1.0` still parses as before.

## Run inside Foundry (2026-12-04)

Environment: Foundry 14.363 installed with `foundry-dev`, E2E baseline world `ilaris-e2e-world-v14363-r1` (checksum verified), headless Chromium without canvas. The Foundry licence agreement was signed for this run with the maintainer's approval.

- E2E-035 (sephrasto.de group sync, GM and player) and E2E-016 (XML import): both pass on the final state of the branch (2 passed, 27.6 s, world reset before the run).
- The first run of E2E-035 failed and uncovered a defect: an imported actor kept `…/kreaturentypen/humanoid.png` instead of its portrait, because the image the system gives a new actor counted as an image someone had chosen. Fixed in `images.js`; the unit test was written first and failed before the fix.
- The second failure was in the test only: the player's actor sat inside collapsed folders. The case now expands the folders (`revealActor`).
- Run against the real server code: a local instance of sephrasto-web (backend and frontend from the repository, own database) with an account, three characters with portraits and tokens, a group with a sync link and an XML download link. The browser's requests to sephrasto.de were redirected to that instance; no request reached sephrasto.de. Import (three actors, six images uploaded into the world), an update after a change on the server ("aktualisiert" detected for exactly that character), the owner dialog as a player without upload permission (image part disabled with the hint) and the link dialog all behaved as specified. The player dialogs were opened and cancelled there; the player's update itself is covered by E2E-035.
- Two display defects seen on the screenshots and fixed: the character table in the group dialog was unreadable (the system's global `tr` backgrounds under light text; reset for the dialog's table), and a group without house rules was announced with "0 Hausregelwerke" (omitted now; unit test first).
- Tutorial journal: opens from the compendium, all twelve images load, text boxes are readable in the dark theme. A chat message with `@UUID[Compendium.Ilaris.kurzuebersichten.JournalEntry.sephrastosync001]` opens the journal on click.

## Test-first evidence

- Importer fixes (task group 2): the play-state and GuP suite (6 of 6 tests) and the rule-updater suite (7 of 7 tests) were run against the unchanged code and failed before the fix. The suites for the dialog-free cores and the pack-ordered resolution were written with their implementation.
- Sync feature (task group 4): the suites for the pure modules (`manifest`, `client`, `diff`, `folders`, `images`) and for `sync.js` were written together with the modules, not strictly before them. To make up for it, six mutations were applied to the finished `sync.js` (wiring `abgeleiteteWertePacks`, skipping the rule-set check in the owner update, storing the manifest ETag after a run with errors, switching the image part on for an owner without upload permission, keeping the individual XML link when a group adopts an actor, moving an actor the game master had moved by hand); five were caught by a failing test. The surviving one is the image part: the image decision itself already returns "no permission" for that case, so the behaviour does not change.
- Fixes of 2026-12-04: the placeholder-image test and the "no house-rule sets" test failed before their fixes.

## Not verified

- No run against staging.sephrasto.de with a real group link (task 8.2). The local instance runs the same server code, but not the deployed configuration (proxy, rate limits, CORS headers of the deployment).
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
- The follow-up issue for creature import is #532.
- The screenshots in the tutorial show invented characters on a local instance; they contain no data from sephrasto.de.

Implementation is committed and pushed on the branch; the OpenSpec change stays active until the open tasks are done.
