## 1. Verify Window Contract

- [x] 1.1 Verify AppV2/Scene/RegionDocument action and context APIs against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Inspect window title, summary formatter and malformed-zone context in current implementation.

## 2. Window Presentation

- [x] 2.1 Remove duplicate heading while retaining scene context and existing toolbar/order.
- [x] 2.2 Format 0/1/many members grammatically and render malformed-zone warnings as a semantic list, preserving current actions/colors.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/combat/zones/_spec/zone-administration-dialog.spec.js` for count labels and warning context.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-040-zone-administration/e2e-040-zone-administration.spec.ts` for one title, list warning and valid-zone action.
- [x] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and restore scene fixture.
