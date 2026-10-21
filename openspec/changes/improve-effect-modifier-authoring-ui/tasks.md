## 1. API and evidence

- [x] 1.1 Verify against Foundry API docs (v14) for `ActiveEffectConfig`, `CompendiumCollection#getIndex`, and settings reads.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and retain existing `expandObject`/`deepClone` usage.

## 2. Unit Tests

- [x] 2.1 Add `scripts/effects/utils/_spec/ilaris-modifier-selector-options.spec.js` for configured catalogs, multiple selections, invalid input, and preserved unknown entries; verify initial failure before implementation.
- [x] 2.2 Extend `scripts/effects/_spec/active-effect-timing.test.js` for unchanged persisted `ordinary`/target identifiers and selector form submission; verify initial failure before implementation.

## 3. Implementation

- [x] 3.1 Build selector choices from configured pack indexes and the situation registry; expose canonical selection/legacy-state helpers.
- [x] 3.2 Update `IlarisActiveEffectConfig` and its template to render searchable multiple selectors, reject unknown new choices, preserve legacy unknown choices, and clarify source/target labels.
- [x] 3.3 Update settings and effect CSS so the stated UI acceptance contract holds in wide and narrow dialogs.

## 4. E2E Tests

- [x] 4.1 Add a focused Playwright case for selecting, saving, reopening, and removing modifier selectors through the visible editor, and for source/target labels. Recheck any existing effect-editor case affected.
- [x] 4.2 Add a focused Playwright assertion for Automation/General description width and control visibility at normal and narrow dialog sizes. Recheck existing settings cases.
- [x] 4.3 Run lifecycle Status/Restart, execute relevant E2E tests with console collection, inspect screenshots, and record results in `runtime-verification.md`.

## 5. Final validation

- [x] 5.1 Run `npm test` and the non-mutating full lint equivalent (`npx eslint .`) after npm install, review changed files, and mark remaining tasks only with evidence.
