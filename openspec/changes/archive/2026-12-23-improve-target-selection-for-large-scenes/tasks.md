## 1. API and Existing Behavior

- [x] 1.1 Verify ApplicationV2 sizing, viewed combat, scene/token matching, combatant visibility and Token targeting against Foundry API docs (v14); check the community wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Inspect existing candidate eligibility, self-selection, callbacks, hooks, target synchronization and regression tests; preserve their contracts and document any actual API constraints.

## 2. Dialog and State

- [x] 2.1 Build the bounded, accessible layout with persistent actions, independent list scrolling and selection count, preserving the existing self-target option.
- [x] 2.2 Implement immediate name search, combinable encounter/disposition filters, distance/name sorting, clearable empty state and no-encounter explanation; preserve existing eligibility and hidden-combatant privacy.
- [x] 2.3 Keep selections in token-aware application state across filtering and rerenders, revalidate on confirmation and preserve callback, Foundry targeting, hooks and cancel behavior.

## 3. Unit Tests

- [x] 3.1 Add `scripts/combat/_spec/target-selection.spec.js` coverage for selection, eligibility, encounter membership, duplicate token identities and scene changes. Search, filters, sorting and cancellation are verified through the actual Foundry UI in E2E, rather than duplicating DOM behavior in unit tests.
- [x] 3.2 Inspect existing combat unit tests and preserve their regression coverage; change expectations only for a documented intended behavior change or demonstrated faulty assumption.

## 4. E2E Tests

- [x] 4.1 Add a deterministic target-picker E2E case using many test-created tokens and a small viewport; verify scrolling, reachable actions, search, filters, sorting and retained selections.
- [x] 4.2 Cover player and GM visibility, hidden combatants, multiple and unstarted encounters, duplicate actor tokens, no encounter, self-target, cancel and actual Foundry target synchronization; clean up only test-created data.
- [x] 4.3 Run existing target/defense cases 010 and 011 and applicable spell-targeting regressions; investigate failures before modifying tests.

## 5. Validation

- [x] 5.1 Run `npm install`, the relevant unit tests, `npm test` and `npm run lint`.
- [x] 5.2 Use the documented Foundry lifecycle helper and isolated or safely cleaned E2E world, run the new and affected E2E tests, and record results.
- [x] 5.3 Review the final diff against all requirements, including accessibility, viewport behavior and player privacy.
