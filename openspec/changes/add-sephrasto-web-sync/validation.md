# Validation

Date: 2026-12-03
Branch: claude/project-thread-gmv6dn
Base: develop / origin/develop merged at ad2117e (merge commit 85fb190)

## Automated checks

- npm ci: passed before tests; no dependency changes.
- npm test (Jest, silent): 56 suites, 763 tests passed. Of these, 131 tests in 8 suites cover `scripts/importer/sephrasto-web/`, and 4 suites cover the importer and rule-updater changes.
- npm run lint: passed without findings. Prettier check on the changed docs, OpenSpec files, importer sources and the E2E case: passed.
- openspec validate add-sephrasto-web-sync --strict: valid.
- Playwright discovery (`npx playwright test --list`): E2E-035 compiles and is listed.
- No compendium source changes; pack-all does not apply.

## Test-first evidence

- Importer fixes (task group 2): the play-state and GuP suite (6 of 6 tests) and the rule-updater suite (7 of 7 tests) were run against the unchanged code and failed before the fix. The suites for the dialog-free cores and the pack-ordered resolution were written with their implementation.
- Sync feature (task group 4): the suites for the pure modules (`manifest`, `client`, `diff`, `folders`, `images`) and for `sync.js` were written together with the modules, not strictly before them. To make up for it, six mutations were applied to the finished `sync.js` (wiring `abgeleiteteWertePacks`, skipping the rule-set check in the owner update, storing the manifest ETag after a run with errors, switching the image part on for an owner without upload permission, keeping the individual XML link when a group adopts an actor, moving an actor the game master had moved by hand); five were caught by a failing test. The surviving one is the image part: the image decision itself already returns "no permission" for that case, so the behaviour does not change.

## Not verified

- No part of this change ran inside Foundry. The development environment could not install Foundry: `foundry-dev install` is refused at the login to foundryvtt.com. Open are therefore the E2E run of E2E-035 and E2E-016 (task 6.5) and the manual run against staging.sephrasto.de (task 8.2).
- `hooks.js` and `dialogs.js` have no unit tests; they are covered only by E2E-035. They were reviewed against the Foundry 14 API pages for `DialogV2`, `ContextMenuEntry`, `Notifications` and the `get{Document}ContextOptions` hooks. The four templates were rendered with Handlebars outside Foundry, with markup in every name from the manifest, and came out escaped.
- The selectors for folder headers and directory entries follow the Foundry 13/14 directory templates and the existing directory code; a running client has not confirmed them.
- Which role `CompendiumCollection.createCompendium` requires (full GM or also Assistant GM) is still open. A refused creation is reported per rule set and does not abort the run.

## Self-review

Decision: PASS_WITH_NOTES (author's review; the independent review of task 8.4 is open)

Reviewed every delta requirement against the implementation and brought proposal, design and specs in line where the implementation deviates. Findings fixed during the review:

- A dialog closed with "Abbrechen" resolved to the action name, which the flows would have treated as a pasted link or a confirmed choice. Confirm buttons now return objects, and everything else counts as cancelled.
- The importer's progress overlay set its text as HTML. The sync uses its own overlay that sets text only; notifications are sent with `clean: true`; names appear in templates through escaped expressions and in dialog titles only.
- The old rule updater exempted Kampfstile from the scripted-Vorteil rule by a field the converter does not write (`system.kategorie` instead of `system.gruppe`). Both are read now.

Notes for the reviewer:

- Deviations from the reviewed proposal are listed in the last note of `proposal.md`.
- The changelog entry sits under a new heading `### v14.2`; `system.json` still says 14.1.0. Version and heading are the maintainers' call at release.
- Rule packs created before this change carry no rule-import flag. Their entries that are missing from a newer XML are reported as kept instead of deleted.
- The follow-up issue for creature import (task 7.2) is not opened yet.

Implementation is committed and pushed on the branch; the OpenSpec change stays active until the open tasks are done.
