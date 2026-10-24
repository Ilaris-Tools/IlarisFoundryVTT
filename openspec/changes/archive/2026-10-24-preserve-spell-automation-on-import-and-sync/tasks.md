## 1. API and ownership

- [x] 1.1 Verify `Actor.updateEmbeddedDocuments`, `Item.update`, `CompendiumCollection.getDocuments`, and imported Item provenance against Foundry API docs (v14).
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and establish explicit supernatural XML and compendium field lists.

## 2. Unit Tests

- [x] 2.1 Add actor synchronization policy tests in `scripts/actors/sheets/_spec/supernatural-item-sync.spec.js` for automation differences, structural equality, local fields, and ambiguous sources (actor-sheets scenarios).
- [x] 2.2 Add `CompendiumUpdater` tests in `scripts/importer/xml_rule_importer/utils/_spec/compendium-updater.spec.js` for XML field ownership, automation text retention, nested fields, effects, and new item creation (importer scenarios).

## 3. Implementation

- [x] 3.1 Update sheet sync to resolve one safe source and write changed compendium-owned supernatural fields while preserving local fields.
- [x] 3.2 Update XML rule importer to write only XML-owned fields for existing supernatural Items and retain automation documentation.
- [x] 3.3 Update beta, house-rule, and manual-test documentation to describe the repaired update behavior.

## 4. E2E Tests

- [x] 4.1 Add an actor-sheet synchronization case for a disposable actor and compendium spell; verify persisted automation and local values (actor-sheets scenarios).
- [x] 4.2 Add an XML rule-update case for a disposable pack and a supernatural Item with Foundry-authored automation; verify XML changes and preserved configuration (importer scenarios).

## 5. Verification and handoff

- [x] 5.1 Run `npm install`, unit tests, lint, Foundry lifecycle status/restart, and targeted E2E regressions; record runtime evidence.
- [x] 5.2 Review the task diff and commit only task-owned files after required E2E checks pass.
