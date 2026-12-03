## 1. API and Setup

- [ ] 1.1 Run `npm install` before any test or build operation.
- [ ] 1.2 Verify against Foundry API docs (v14): `CompendiumCollection.createCompendium` role requirement (full GM or Assistant GM), the folder context-menu hook name in the actor directory (`getFolderContextOptions`) and its `(application, menuItems)` signature, the `renderActorDirectory` signature, `FilePicker.upload` and `FilePicker.createDirectory` arguments and source name for world paths, and whether `Document#setFlag` accepts the scope `ilaris` for system id `Ilaris`. Record the answers in `design.md` Open Questions.
- [ ] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers (fetch or timeout helpers, `mergeObject`, `getProperty`/`setProperty`) before writing `client.js` and update payloads.
- [ ] 1.4 Copy a schema-5 manifest, one character XML, one house-rule database XML and two small WebP files from the sephrasto-web test data into `scripts/importer/sephrasto-web/_spec/fixtures/`, including one creature entry and a mixed rule-set group.

## 2. Unit Tests: Importer Changes

- [ ] 2.1 Create `scripts/importer/_spec/xml-character-sync-state.spec.js`: wounds, exhaustion, `schips_stern`, `asp_stern`, `kap_stern`, `gup_stern` unchanged after sync; GuP `max` written without resetting `value`; `value` capped at a lowered maximum. Verify the tests fail before implementation.
- [ ] 2.2 Create `scripts/importer/_spec/xml-character-cores.spec.js`: dialog-free create and apply cores show no dialog; the dialog wrappers call the cores; part selection (Werte, Ausrüstung, Notizen) changes only its own data.
- [ ] 2.3 Create `scripts/importer/_spec/find-item-in-compendium.spec.js`: given pack order wins, fallback to configured packs, unchanged behaviour without a pack list, Pre-Effekt inheritance for `zauber`/`liturgie`/`anrufung`, own Pre-Effekte kept, inherited items reported.
- [ ] 2.4 Create `scripts/importer/xml_rule_importer/utils/_spec/compendium-updater.spec.js`: Vorteil with script updated in place (same `_id`, `img`, `folder`, `flags`, `ownership`), `flags.ilaris.ruleImport` set on create and update, only flagged items deleted and unflagged ones reported, `system.preEffects` preserved, exact pack-name matching for substring-related rule-set names.
- [ ] 2.5 Verify against Foundry API docs (v14) for the document and collection mocks used in 2.1-2.4; check foundryvtt.wiki for relevant `foundry.utils.*` helpers used in fixtures.

## 3. Importer Changes

- [ ] 3.1 Split `importCharacterFromXml` and `updateActorFromXml` into dialog-free cores with `parts`, `packOrder`, `folderId` and `flags` options; keep the existing dialog flows as wrappers.
- [ ] 3.2 Fix `createActorUpdatesFromXml` to write only the GuP maximum and cap the current value; add the Notizen and Ausrüstung parts to the apply core.
- [ ] 3.3 Extend `findItemInCompendium` with the optional ordered pack list and the Pre-Effekt inheritance from the system packs; return the list of inherited items to the caller.
- [ ] 3.4 Update `CompendiumUpdater`: in-place Vorteil update, `ruleImport` flag, flag-scoped deletion with a "kept" result list, `preEffects` in `FOUNDRY_ONLY_PROPERTIES`, exact pack matching; let `CompendiumCreator` derive a collision-free pack id from an optional suffix.
- [ ] 3.5 Relax the manual sync icon in `scripts/core/init.js` to `actor.isOwner`; keep the XML import entry behind `ACTOR_CREATE`.
- [ ] 3.6 Verify against Foundry API docs (v14) for 3.1-3.5; check foundryvtt.wiki for relevant `foundry.utils.*` helpers before building update payloads.
- [ ] 3.7 Run the suites from group 2 and the existing importer suites; all pass.

## 4. Unit Tests: Sephrasto Web Sync

- [ ] 4.1 Create `scripts/importer/sephrasto-web/_spec/manifest.spec.js`: schema 5 accepted, 4 and 6 rejected, unresolvable `regelwerk` rejected, creature entries classified, both URL prefixes accepted.
- [ ] 4.2 Create `scripts/importer/sephrasto-web/_spec/client.spec.js` with mocked `fetch`: 200 with ETag, `If-None-Match` sent, 304, 404, 429 with `Retry-After`, network failure mapping to the German messages.
- [ ] 4.3 Create `scripts/importer/sephrasto-web/_spec/diff.spec.js`: neu, aktualisiert (each of the four change markers), unverändert, verknüpfen?, nicht mehr in der Gruppe, Kreatur; rule-set neu and version bump; version bump marks dependent actors.
- [ ] 4.4 Create `scripts/importer/sephrasto-web/_spec/folders.spec.js`: path to folder chain, depth capping with joined segments, move versus no-move decision, nothing deleted.
- [ ] 4.5 Create `scripts/importer/sephrasto-web/_spec/images.spec.js`: update on changed ETag with empty or own image, foreign image kept, `null` never clears, no upload attempt without `FILES_UPLOAD` and the notice text.
- [ ] 4.6 Create `scripts/importer/sephrasto-web/_spec/sync.spec.js`: order rule sets → settings → characters, rule set skipped by `(ref, version)`, pack settings wired once and `abgeleiteteWertePacks` untouched, repeated run matches by character id, owner update without further permissions, missing rule-set version blocks a non-GM, unreadable pack blocks, removed character blocks, only selected parts and characters written, manifest ETag stored after the run, no image field ever set to a sephrasto.de address.
- [ ] 4.7 Create `scripts/importer/sephrasto-web/_spec/self-link.spec.js`: single-entry manifest picked automatically, several entries offered without creatures, link stored without `ACTOR_CREATE`, not offered on linked or foreign actors, house rules missing in the world warn and continue with unresolved items listed, no compendium or setting change for self-linked actors, adoption by a later group sync, link removal.
- [ ] 4.8 Verify against Foundry API docs (v14) for the mocks used in 4.1-4.7; check foundryvtt.wiki for relevant `foundry.utils.*` helpers used in fixtures.

## 5. Sephrasto Web Sync

- [ ] 5.1 Implement `manifest.js`, `client.js`, `diff.js` and the pure parts of `folders.js` and `images.js` until groups 4.1-4.5 pass.
- [ ] 5.2 Register the hidden world setting `sephrastoRegelwerke` and its name constant in `scripts/settings/`; add it to the settings spec list if the registered-settings requirement enumerates settings.
- [ ] 5.3 Implement `sync.js`: group import, group update, owner update, rule-set import through `XMLRuleImporter.updateAndSyncPacks`, pack wiring, folder creation and moves, image upload with directory creation, flag writes, summary data.
- [ ] 5.4 Implement self-linking in `sync.js`: link and unlink, `quelle` flag, warn-and-continue rule-set handling, adoption in the group diff.
- [ ] 5.5 Implement the AppV2 dialogs with Handlebars templates and scoped styles: import dialog (link, hint, manifest preview, folder name, base-rules checkbox, visibility notice), update dialog (rule-set rows, character rows, part checkboxes), owner dialog (part checkboxes, disabled image part with hint), link dialog (link, visibility notice, character choice), summary dialog. Register the stylesheet.
- [ ] 5.6 Implement `hooks.js`: "Sephrasto" header button with menu, root-folder header icon and context-menu entry, per-actor icon for linked actors the user owns, "Mit sephrasto.de verknüpfen" on unlinked owned `held` actors and "Verknüpfung lösen" on self-linked ones; import it from `scripts/core/hooks.js` and remove the replaced button code from `scripts/core/init.js`.
- [ ] 5.7 Verify against Foundry API docs (v14) for 5.2-5.6; check foundryvtt.wiki for relevant `foundry.utils.*` helpers before manipulating settings and flag data.
- [ ] 5.8 Run the suites from group 4; all pass.

## 6. E2E Tests

- [ ] 6.1 Update `e2e/cases/e2e-016-xml-import` for the "Sephrasto" header menu; keep its import and sync assertions as regression coverage.
- [ ] 6.2 Create `e2e/cases/e2e-035-sephrasto-web-sync/` with `page.route` fixtures for manifest, XML, images and rule XML. Cover the scenarios: manifest preview before import, characters imported into a linked folder tree, known rule-set version skipped, unchanged manifest, changed character detected, actor moved by the sync, wounds and current energy kept.
- [ ] 6.3 Add the player flow to 6.2: an owning player without `FILES_UPLOAD` updates values and sees the image notice; a non-owned actor shows no action; the player links a second owned, unlinked actor to a one-character fixture manifest and updates it. Reuse the shared login and actor snapshot fixtures and restore the world state afterwards.
- [ ] 6.4 Verify against Foundry API docs (v14) for test setup and restore in 6.1-6.3; check foundryvtt.wiki for relevant `foundry.utils.*` helpers used for snapshots.
- [ ] 6.5 Run both cases against the local Foundry server and record the result.

## 7. Documentation

- [ ] 7.1 Update `docs/hausregeln.md` (house rules can be imported; group sync imports them automatically), `docs/faq.md` (how to sync a group, who can do what, link visibility, image permission), `docs/einstellungen.md` (pack settings touched by the sync) and the changelog.
- [ ] 7.2 Open a follow-up issue for creature import from `json_url` and link it from #522.
- [ ] 7.3 Open a follow-up issue in ArneStrehlow/sephrasto-web for a per-character sync link ("Sync-Link für diesen Charakter") that serves the same manifest shape.

## 8. Validation and Review

- [ ] 8.1 Run `npm test` and `npm run lint`; resolve regressions and change-related violations.
- [ ] 8.2 Run a manual sync against `staging.sephrasto.de` with a real group link: import, unchanged run, changed run, owner update as a player.
- [ ] 8.3 Run `openspec validate add-sephrasto-web-sync --strict` and review every delta requirement against the implementation.
- [ ] 8.4 Obtain an independent risk-based review with PASS, PASS_WITH_NOTES or BLOCK; address high-confidence findings and record the evidence in `validation.md`.

Compendium `_source` data is unchanged, so `npm run pack-all` is not applicable.
