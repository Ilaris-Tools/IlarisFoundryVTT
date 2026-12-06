## 1. API and Setup

- [x] 1.1 Run `npm install` before any test or build operation.
- [x] 1.2 Verify against Foundry API docs (v14): `CompendiumCollection.createCompendium` role requirement (full GM or Assistant GM), the folder context-menu hook name in the actor directory (`getFolderContextOptions`) and its `(application, menuItems)` signature, the `renderActorDirectory` signature, `FilePicker.upload` and `FilePicker.createDirectory` arguments and source name for world paths, and whether `Document#setFlag` accepts the scope `ilaris` for system id `Ilaris`. Record the answers in `design.md` Open Questions. Done except the `createCompendium` role, which the documentation does not state; it stays an open question to observe in a running Foundry.
- [x] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers (fetch or timeout helpers, `mergeObject`, `getProperty`/`setProperty`) before writing `client.js` and update payloads. `foundry.utils.fetchJsonWithTimeout` exists but cannot send `If-None-Match` or expose the status and `ETag`, so `client.js` keeps its own `fetch` wrapper.
- [x] 1.4 Copy a schema-5 manifest, one character XML, one house-rule database XML and two small WebP files from the sephrasto-web test data into `scripts/importer/sephrasto-web/_spec/fixtures/`, including one creature entry and a mixed rule-set group.

## 2. Unit Tests: Importer Changes

- [x] 2.1 Create `scripts/importer/_spec/xml-character-sync-state.spec.js`: wounds, exhaustion, `schips_stern`, `asp_stern`, `kap_stern`, `gup_stern` unchanged after sync; GuP `max` written without resetting `value`; `value` capped at a lowered maximum. Verified failing before the fix (6 of 6 tests).
- [x] 2.2 Create `scripts/importer/_spec/xml-character-cores.spec.js`: dialog-free create and apply cores show no dialog; the dialog wrappers call the cores; part selection (Werte, Ausrüstung, Notizen) changes only its own data.
- [x] 2.3 Create `scripts/importer/_spec/find-item-in-compendium.spec.js`: given pack order wins, fallback to configured packs, unchanged behaviour without a pack list, Pre-Effekt inheritance for `zauber`/`liturgie`/`anrufung`, own Pre-Effekte kept, inherited items reported.
- [x] 2.4 Create `scripts/importer/xml_rule_importer/utils/_spec/compendium-updater.spec.js`: Vorteil with script updated in place (same `_id`, `img`, `folder`, `flags`, `ownership`), `flags.ilaris.ruleImport` set on create and update, only flagged items deleted and unflagged ones reported, `system.preEffects` preserved, exact pack-name matching for substring-related rule-set names.
- [x] 2.5 Verify against Foundry API docs (v14) for the document and collection mocks used in 2.1-2.4; check foundryvtt.wiki for relevant `foundry.utils.*` helpers used in fixtures.

## 3. Importer Changes

- [x] 3.1 Split `importCharacterFromXml` and `updateActorFromXml` into dialog-free cores with `parts`, `packOrder`, `folderId` and `flags` options; keep the existing dialog flows as wrappers.
- [x] 3.2 Fix `createActorUpdatesFromXml` to write only the GuP maximum and cap the current value; add the Notizen and Ausrüstung parts to the apply core.
- [x] 3.3 Extend `findItemInCompendium` with the optional ordered pack list and the Pre-Effekt inheritance from the system packs; return the list of inherited items to the caller.
- [x] 3.4 Update `CompendiumUpdater`: in-place Vorteil update, `ruleImport` flag, flag-scoped deletion with a "kept" result list, `preEffects` in `FOUNDRY_ONLY_PROPERTIES`, exact pack matching. The collision-free file name for a second rule set of the same name is built in `sephrasto-web/sync.js` (name plus the first eight characters of the `ref`), so `CompendiumCreator` needed no suffix option; the updater returns the pack ids instead.
- [x] 3.5 Relax the manual sync icon to `actor.isOwner`; keep the XML import button behind `ACTOR_CREATE`. Both now live in `scripts/importer/sephrasto-web/hooks.js`.
- [x] 3.6 Verify against Foundry API docs (v14) for 3.1-3.5; check foundryvtt.wiki for relevant `foundry.utils.*` helpers before building update payloads.
- [x] 3.7 Run the suites from group 2 and the existing importer suites; all pass.

## 4. Unit Tests: Sephrasto Web Sync

- [x] 4.1 Create `scripts/importer/sephrasto-web/_spec/manifest.spec.js`: schema 5 accepted, 4 and 6 rejected, unresolvable `regelwerk` rejected, creature entries classified, both URL prefixes accepted.
- [x] 4.2 Create `scripts/importer/sephrasto-web/_spec/client.spec.js` with mocked `fetch`: 200 with ETag, `If-None-Match` sent, 304, 404, 429 with `Retry-After`, network failure mapping to the German messages.
- [x] 4.3 Create `scripts/importer/sephrasto-web/_spec/diff.spec.js`: neu, aktualisiert (each of the four change markers), unverändert, verknüpfen?, nicht mehr in der Gruppe, Kreatur; rule-set neu and version bump; version bump marks dependent actors.
- [x] 4.4 Create `scripts/importer/sephrasto-web/_spec/folders.spec.js`: path to folder chain, depth capping with joined segments, move versus no-move decision, nothing deleted.
- [x] 4.5 Create `scripts/importer/sephrasto-web/_spec/images.spec.js`: update on changed ETag with empty or own image, foreign image kept, `null` never clears, no upload attempt without `FILES_UPLOAD` and the notice text.
- [x] 4.6 Create `scripts/importer/sephrasto-web/_spec/sync.spec.js`: order rule sets → settings → characters, rule set skipped by `(ref, version)`, pack settings wired once and `abgeleiteteWertePacks` untouched, repeated run matches by character id, owner update without further permissions, missing rule-set version blocks a non-GM, unreadable pack blocks, removed character blocks, only selected parts and characters written, manifest ETag stored after the run, no image field ever set to a sephrasto.de address.
- [x] 4.7 Create `scripts/importer/sephrasto-web/_spec/individual-link.spec.js`: XML link accepted, PDF or unparsable response rejected, link stored without `ACTOR_CREATE`, not offered on linked or foreign actors, update equals the manual XML sync for the same XML and parts, no image fetch or upload, no compendium or setting change, adoption by name in a later group sync replaces the link, link removal, manual XML sync on a group-linked actor clears the change marker.
- [x] 4.8 Verify against Foundry API docs (v14) for the mocks used in 4.1-4.7; check foundryvtt.wiki for relevant `foundry.utils.*` helpers used in fixtures.

## 5. Sephrasto Web Sync

- [x] 5.1 Implement `manifest.js`, `client.js`, `diff.js` and the pure parts of `folders.js` and `images.js` until groups 4.1-4.5 pass.
- [x] 5.2 Register the hidden world setting `sephrastoRegelwerke` and its name constant in `scripts/settings/`; add it to the settings spec list if the registered-settings requirement enumerates settings.
- [x] 5.3 Implement `sync.js`: group import, group update, owner update, rule-set import through `XMLRuleImporter.updateAndSyncPacks`, pack wiring, folder creation and moves, image upload with directory creation, flag writes, summary data.
- [x] 5.4 Implement individual XML links in `sync.js`: link validation, link and unlink, `quelle` flag, update through the manual sync core, adoption by name in the group diff; clear `aktualisiertAm` in the manual XML sync wrapper for group-linked actors.
- [x] 5.5 Implement the dialogs (`DialogV2.wait` with Handlebars templates instead of custom AppV2 classes) and scoped styles: import dialog (link, hint, manifest preview, folder name, base-rules checkbox, visibility notice), update dialog (rule-set rows, character rows, part checkboxes), owner dialog (part checkboxes, disabled image part with hint), link dialog (link, visibility notice), summary dialog. Register the stylesheet. The import runs as two dialogs: the link dialog, then the group dialog with the preview.
- [x] 5.6 Implement `hooks.js`: a second header button "Gruppe von sephrasto.de" beside the unchanged XML import button (instead of one button with a menu), root-folder header icon and context-menu entry, per-actor icon for linked actors the user owns, "Mit sephrasto.de verknüpfen" on unlinked owned `held` actors and "Verknüpfung lösen" on individually linked ones; import it from `scripts/core/hooks.js` and remove the replaced button code from `scripts/core/init.js`.
- [x] 5.7 Verify against Foundry API docs (v14) for 5.2-5.6; check foundryvtt.wiki for relevant `foundry.utils.*` helpers before manipulating settings and flag data.
- [x] 5.8 Run the suites from group 4; all pass.

## 6. E2E Tests

- [x] 6.1 Not applicable: the XML import button kept its class and place, so `e2e/cases/e2e-016-xml-import` is unchanged and stays as regression coverage.
- [x] 6.2 Create `e2e/cases/e2e-035-sephrasto-web-sync/` with `page.route` fixtures for manifest, XML, images and rule XML. Cover the scenarios: manifest preview before import, characters imported into a linked folder tree, known rule-set version skipped, unchanged manifest, changed character detected, actor moved by the sync, wounds and current energy kept.
- [x] 6.3 Add the player flow to 6.2: an owning player without `FILES_UPLOAD` updates values and sees the image notice; a non-owned actor shows no action; the player links a second owned, unlinked actor to a fixture XML download link and updates it. Reuse the shared login and actor snapshot fixtures and restore the world state afterwards.
- [x] 6.4 Verify against Foundry API docs (v14) for test setup and restore in 6.1-6.3; check foundryvtt.wiki for relevant `foundry.utils.*` helpers used for snapshots.
- [x] 6.5 Run both cases against the local Foundry server and record the result. Both pass on Foundry 14.363 with the baseline world (2026-12-04). The first run of E2E-035 failed twice: new actors kept the system's default image (a defect, fixed in `images.js` with a failing-first unit test), and the player's actor sat in collapsed folders (a test-only fix, `revealActor`).

## 7. Documentation

- [x] 7.1 Update `docs/hausregeln.md` (house rules can be imported; group sync imports them automatically), `docs/faq.md` (how to sync a group, who can do what, link visibility, image permission), `docs/einstellungen.md` (pack settings touched by the sync) and the changelog.
- [x] 7.2 Open a follow-up issue for creature import from `json_url` and link it from #522. Opened as #532; it references #522.

- [x] 7.3 Add the tutorial journal "Übersicht: Sephrasto-Web-Sync" to `comp_packs/kurzuebersichten/_source/` (page HTML in `_source/templates/`), with screenshots from sephrasto.de to Foundry including the update, each with a red frame around the control to use, under `assets/images/tutorial/`. Use valid 16-character ids so that `@UUID` links to it open on click.
- [x] 7.4 Move the changelog entry to `### v14.3` and follow the tutorial pattern of `utils/changelog-parser.js` (`#### Breaking Changes`, `Import erforderlich: Nein`, `Tutorials:` line); link the journal inline in the first bullet because the parser strips the marker line from the dialog. Point `docs/faq.md` at the journal.
- [x] 7.5 Run `npm run pack-all`, open the journal in Foundry (all images load, readable in the dark theme) and click its `@UUID` link in a chat message.

## 9. Creature Import (added 2026-12-04, closes #532)

- [x] 9.1 Copy a creature file of the staging test group (Wolf), add a synthetic creature that uses every part of the format (Sumpfkrokodil), and copy the base trait table of sephrasto-web (`backend/app/data/kreaturenregeln.xml`) into fixtures and into `scripts/importer/sephrasto-web/kreaturenregeln.js`.
- [x] 9.2 Create `scripts/importer/sephrasto-web/_spec/kreatur.spec.js` first: file validation (format, version, one creature, schema version), the field mapping of the design table for both fixtures, trait labels with `stufe`, parameters and note, Vorteil and Regel resolution without scripts or effects, unresolved references reported, supernatural entries, attack range and configuration, the update payload that keeps play state.
- [x] 9.3 Extend `manifest.spec.js` (creature entries with `json_url` and images, unknown kinds), `diff.spec.js` (creature rows, adoption by kind) and `images.spec.js` (creature-type icons as placeholders); verify the new cases fail.
- [x] 9.4 Implement `kreatur.js`, the manifest and diff changes and the creature branch in `sync.js` (create, update, images, owner update) until 9.2 and 9.3 pass; extend `sync.spec.js` for create, update with kept play state and hand-added items, invalid file, owner update.
- [x] 9.5 Show creatures in the group dialog and the summary (`view.js`, templates, texts); remove "Kreatur (nicht unterstützt)" in favour of "nicht unterstützt" for unknown kinds.
- [x] 9.6 Verify against Foundry API docs (v14) for `Actor.create` with embedded items and `deleteEmbeddedDocuments`; check foundryvtt.wiki for relevant `foundry.utils.*` helpers before building update payloads. Read from the installed 14.363 source; the update uses dotted keys, so no helper is needed. A batch `createEmbeddedDocuments` does not keep item order, see `validation.md`.
- [x] 9.7 Extend E2E-035 with a creature: created with attacks and traits, updated after a change, play state kept.
- [x] 9.8 Update `docs/faq.md`, the tutorial journal and the changelog entry; run `npm run pack-all`.
- [x] 9.9 Run the creature import against staging.sephrasto.de: the two creatures of the test group, a creature with images, a change on the server.

## 8. Validation and Review

- [x] 8.1 Run `npm test` and `npm run lint`; resolve regressions and change-related violations.
- [x] 8.2 Run a manual sync against `staging.sephrasto.de` with a real group link: import, unchanged run, changed run, owner update as a player. Done on 2026-12-04 with a group link the maintainer provided (six characters, two creatures, base rules only): all four steps pass, see `validation.md`. The "changed" run was simulated by ageing the state stored in the world, because the test had no write access to staging. That group has no images, house rules or subfolders; those ran against the sephrasto-web server code started locally (three characters, six images) and in E2E-035, and later the same day against staging with a test account (images, real changes, folder moves, the individual XML link, a house-rule set with a new version), see `validation.md`.
- [x] 8.3 Run `openspec validate add-sephrasto-web-sync --strict` and review every delta requirement against the implementation.
- [x] 8.4 Obtain an independent risk-based review with PASS, PASS_WITH_NOTES or BLOCK; address high-confidence findings and record the evidence in `validation.md`. Done on 2026-12-04: three reviewers on `4f85d65` (BLOCK, BLOCK, PASS_WITH_NOTES), fixes in task group 10, and a fourth reviewer on the fixes `4f85d65..8a2f6ed` (PASS_WITH_NOTES; its findings are handled in 10.13). Decisions and findings are in `validation.md`.

## 10. Review Fixes (added 2026-12-04)

- [x] 10.1 Current energy: add failing tests for energy granted by Vorteile, then align `asp_stern`, `kap_stern` and `gup_stern` with the derived maximum after the sync and at creation.
- [x] 10.2 Image folder: add failing tests, then create the upload folder in every group run and never as a user who is not a game master.
- [x] 10.3 Rule updater: add failing tests, then create the pack of a new entry type, remove effects of a removed script, move new packs into their folder, follow `notify`, skip folder and packs for an empty rule file.
- [x] 10.4 Rule sets in the sync: add failing tests, then import `hausregeln_url`, grade failures (pack errors fail the rule set, entry errors mark it incomplete), detect deleted packs, wire only new packs, never go back to an older version, and keep clear of packs of a manual rule import.
- [x] 10.5 Manifest and transport: add failing tests, then require UUID ids and refs, text markers and same-origin addresses, cover the body with the time limit, and reject a 304 to an unconditional request.
- [x] 10.6 Group flow: add failing tests, then recognise a group under a regenerated or older-form link, store the ETag only when a diff after the run is clean, list every actor linked to one character, bind the actor-level update to a linked group folder, give new actors their images regardless of parts, and refuse a character file for a creature actor.
- [x] 10.7 Creatures: add failing tests, then name unnamed traits, look up weapon properties and talents among the traits, split spell lists at their own commas, keep unknown entries out of the spell items, keep the note of a variant-resolved Vorteil, use the only movement as speed, read tables by own keys, follow a changed creature type with the type icon, and create before delete on update.
- [x] 10.8 Manoeuvre lists: add `loadConfiguredManoevers` with tests and use it in `combat-item.js` and `angriff.js`.
- [x] 10.9 Extend E2E-035 to serve the house-rule file and assert that the complete database is never requested; run E2E-035 and E2E-016.
- [x] 10.10 Run the changed flows against staging.sephrasto.de: import with house rules, a new rule version with a new entry type and a removed script, a player's update with upload permission, a regenerated link.
- [x] 10.11 Correct `CHANGELOG.md`, `docs/faq.md`, `docs/hausregeln.md`, `docs/einstellungen.md` and the tutorial journal; run `npm run pack-all`.
- [x] 10.12 Bring the delta specs, design and proposal in line; run `openspec validate add-sephrasto-web-sync --strict`.
- [x] 10.13 Re-review findings: add failing tests, then keep an incomplete rule set from being repaired with an older version, accept a replaced link only on the same server, move folder and actors to a new link before anything is fetched, keep the name of a rule set before its first import, leave the optional base rules out of the pending check, and report entries Foundry did not create. Narrow the "Entry left out" scenario to the parts the comparison tracks.

## 11. Maintainer Feedback (added 2026-12-05)

- [x] 11.1 Merge `develop` after the 14.2 release and resolve the conflicts (changelog, two doc pages, the rule updater and its tests); the rule updater keeps develop's partial update of spells and this change's options.
- [x] 11.2 Reproduce the group dialog with 120 entries in a small window, then keep its buttons in view: content scrolls, footer stays. Add an E2E test that fails with the old styles.
- [x] 11.3 Add "Alle auswählen" with a counter to the group dialog (`select-all.js`, tests first) and assert it in E2E-035.
- [x] 11.4 Remove the option to import the base rules, with tests first: no request, no compendium, no pack order for base-rule characters.
- [x] 11.5 Name the manifest link in the tutorial, FAQ and link dialog, state that the ZIP is never downloaded, and retake the four screenshots that changed; run `npm run pack-all`.
- [x] 11.6 Bring the delta spec and design in line; run the unit suite, lint, `openspec validate --strict`, E2E-035 and E2E-016.

## 12. Selection per Character and Manoeuvres per Rule Set (added 2026-12-05)

- [x] 12.1 Manoeuvres: add failing tests, then offer a group-imported character only the manoeuvre packs of its own rule set (`manoeverPackIdsFor`), and pass the actor from `combat-item.js` and `angriff.js`.
- [x] 12.2 Selection per character: add failing tests, then store `auswahl` on the actor (`saveSelection`, `selectionState`), apply it in group and owner updates, set the change markers for an applied selection, hide image changes outside a selection, and mark a widened selection as waiting.
- [x] 12.3 Forced images: add failing tests, then add `bilderErzwingen` to the parts and `force` to `decideImageUpdate`.
- [x] 12.4 Dialogs: add failing tests for the view models and the form wiring, then add "Für diesen Charakter merken" to the owner dialog, the control per row and the selection dialog to the group dialog, and render the rows again after a change (`parts.hbs`, `group-rows.hbs`, `selection-dialog.hbs`, `parts-form.js`).
- [x] 12.5 Extend E2E-035 (player remembers a selection, game master sees and changes selections, forced image, "Alles aktuell" afterwards) and let it find the folder of its own group; run E2E-035, E2E-016 and the combat dialog cases.
- [x] 12.6 Check the group, selection and owner dialogs with 120 linked entries in a 1280×720 window.
- [x] 12.7 Update tutorial, FAQ, settings page and changelog; retake the three screenshots that changed and add the one of the selection dialog; run `npm run pack-all`.
- [x] 12.8 Bring the delta specs, design and proposal in line; run the unit suite, lint and `openspec validate --strict`.

## 13. Second Independent Review (added 2026-12-06)

- [x] 13.1 Have three fresh reviewers read the commits no reviewer had read (`14e1f15`, `0517a18`, `85c5005`, `01f08f2`): sync logic and stored state, dialogs and user-facing texts, manoeuvres with the rule importer and the test evidence. Check every finding before acting on it.
- [x] 13.2 Waiting mark: take over the reviewer's failing tests, then keep or set the mark after an owner update that does not bring everything the actor's parts cover, report a missing upload permission only for images the parts cover, and ignore the marks of actors a clean run found removed.
- [x] 13.3 Rule sets: add failing tests, then let the second of two same-named rule sets see a name reserved in the same run, compare trimmed names for entries Foundry did not create, and label a newer, incomplete rule set in the group dialog.
- [x] 13.4 Dialogs: add failing tests, then make "Abbrechen" a plain button so Enter confirms, keep Enter on a tick box from submitting, escape notifications, keep the image part of the group default for a game master without upload permission, keep a row's tick while its status stays, return the focus to the row control, and warn about a deleted actor (`dialog-wiring.js`).
- [x] 13.5 Add tests for behaviour whose mutation survived: the manoeuvre callers, a creature flag as the import writes it, the pack of a new entry type, and the owner path of the selection scenarios.
- [x] 13.6 Correct FAQ and tutorial statements the review found wrong; run `npm run pack-all`.
- [x] 13.7 Extend E2E-035 (Enter in the link field and on a tick box, kept tick and focus after a row's selection changed); run E2E-035 and E2E-016.
- [x] 13.8 Bring the delta specs and the validation record in line, correct the claims the review found false, and run the unit suite, lint and `openspec validate --strict`.

## 14. Third Independent Review and Staging Run with House Rules (added 2026-12-06)

- [x] 14.1 Have three fresh reviewers read `e88224f`: the fixes of `db21041`, the effect of a house-rule import on other actors, and the house-rule import path end to end. Check every finding before acting on it.
- [x] 14.2 Staging: import a base-rule collection and a house-rule collection next to actors outside every group, raise the house rules to a new version, and compare the outside actors' stored data, derived values, effects, manoeuvre lists and weapon properties.
- [x] 14.3 Add failing tests, then let house rules decide lookups by name only for the characters of their rule set (`rule-scope.js`): manoeuvres, weapon properties, the importer's lookup, "Sync Items", talent options; keep both entries of a split manoeuvre; leave rows matched by name out of "Alle auswählen".
- [x] 14.4 Add failing tests, then keep a waiting mark a group run cannot settle, stop marking creatures for parts they lack, ignore incomplete rule sets of removed actors, and wire pack settings before recording a rule set.
- [x] 14.5 Add failing tests, then give house-rule spells every missing automation field of the system's spell, align the automation of house-rule manoeuvres after each import, map Sephrasto categories to the system's groups, and name what the import does not take over.
- [x] 14.6 Rerun the staging comparison on a fresh world, also with the pack settings saved in Foundry's order and with a manual XML sync of outside characters.
- [x] 14.7 Update docs, tutorial, design, delta specs and this record; run the unit suite, lint, `openspec validate --strict`, E2E-035, E2E-016 and the combat dialog cases.

The tutorial journal is the only compendium `_source` change; `npm run pack-all` ran for it (tasks 7.5 and 9.8).
