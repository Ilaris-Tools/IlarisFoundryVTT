## 1. Permission and placement audit

- [x] 1.1 Verify current creature creation/reuse and player permissions, including the difference from embedded Item summoning; document any distinction between the running implementation and older specs.
- [x] 1.2 Check Foundry v14 User, Actor and Token APIs, role defaults and community wiki helpers; verify the precise German names shown by Foundry.

## 2. Guidance

- [x] 2.1 Add a concise German in-game hint near creature-summoning configuration or use, following the UI acceptance contract; retain existing controls.
- [x] 2.2 Update the existing beta guide and in-game quick reference with the conditional Actor permission, Token permission, GM role and Item-summoning distinction.
- [x] 2.3 If the journal compendium source is changed, run `npm run pack-all` and the prescribed Foundry lifecycle `PackAndRestart` before E2E.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/items/sheets/_spec/pre-effect-item.spec.js` or the relevant source-data checks as needed for accurate, discoverable guidance; preserve existing assertions.

## 4. E2E Tests

- [x] 4.1 Extend or complement `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` with GM/player roles and both new-Actor and existing-Actor cases; capture the real in-game hint and restore permissions and exact test-created documents.
- [x] 4.2 Record runtime evidence, screenshot, console diagnostics and any remaining manual boundaries.

## 5. Final validation

- [x] 5.1 Run `npm install`, focused tests, `npm test`, `npm run lint`, and relevant documentation checks; review the final diff and links.
