## 1. Implementation

- [x] 1.1 Verify the existing ActiveEffectConfig integration against Foundry API docs (v14) and check foundryvtt.wiki for relevant foundry.utils.\* helpers; implement and unit-test meaningful armed-payload detection.
- [x] 1.2 Add the armed contribution to ranged preview context and its total using the same resolver as the roll; verify no duplicate roll contribution.
- [x] 1.3 Move the Pre-Effect disclosure after its title and retain accessible labeling and wrapping.

## 2. Unit Tests

- [x] 2.1 Add or update effect config unit tests for empty default and meaningful armed payloads.
- [x] 2.2 Update `scripts/combat/_spec/fernkampf_angriff.spec.js` for the separate +4 armed row and accurate total.

## 3. E2E Tests

- [x] 3.1 Extend E2E-033 to verify the visible Falkenauge Tiergeist ranged preview, matching total/roll, and one-charge consumption; verify ordinary effects omit the armed summary using Actor embedded-document APIs documented for Foundry v14.
- [x] 3.2 Parent coordinator: run change-specific Foundry runtime verification and record evidence in `runtime-verification.md` without mutating the user's active world.

## 4. Validation

- [x] 4.1 Run `npm install`, focused unit tests, `npm test`, and `npm run lint`.
- [x] 4.2 Review the complete diff and confirm no compendium data, migration, or charge-consumption behavior changed.
