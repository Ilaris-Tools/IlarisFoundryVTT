## 1. Foundations

- [x] 1.1 Verify the Foundry v14 API and check foundryvtt.wiki for relevant foundry.utils helpers.
- [x] 1.2 Implement world catalogue, validation, stable existing IDs, reset and migration behavior.
- [x] 1.3 Add settings and shared autocomplete/creation in ActiveEffect and Pre-Effect editors.

## 2. Roll integration

- [x] 2.1 Reuse resolver matching for relevant multi-selection, implication, source breakdown and stacking across skill, attribute and supernatural dialogs.
- [x] 2.2 Integrate conditions into melee and ranged AT, VT and damage, preserving attack context and existing Bannschwert behavior.
- [x] 2.3 Preserve Bedächtig on every probe while waiting in a Rededuell, including existing embedded copies.
- [x] 2.4 Preserve Corpofesso physical exertion, Corpofrigo movement and exclusive Kraftlinie behavior.

## 3. Illustrated tutorial

- [ ] 3.1 Extend the discoverable situational advantages journal with German walkthroughs, real screenshots, numbered callouts and exercises covering catalogue, effects and combat. Screenshots and exercises are present; image callout overlays remain to be added.
- [x] 3.2 Inspect screenshots and links in Foundry, verify labels and accessibility, then run npm run pack-all after compendium source changes.
- [x] 3.3 Keep the disposable manual-test.md current for the final implementation.

## 4. Unit Tests

- [x] 4.1 Add catalogue validation and migration tests and cover matching and stacking with resolver and contextual-effect regression tests.
- [x] 4.2 Run the existing skill API tests and update relevant combat and settings tests, preserving existing required assertions.

## 5. E2E Tests

- [x] 5.1 Add GM/player E2E coverage for custom conditions, parent implication, sources, multiple selection, AT/VT and damage in an isolated baseline world.
- [x] 5.2 Regression-run E2E 032 situative Vorteile, 047 Corpofesso, 050 Corpofrigo and 031 stacking, diagnosing any necessary test changes.
