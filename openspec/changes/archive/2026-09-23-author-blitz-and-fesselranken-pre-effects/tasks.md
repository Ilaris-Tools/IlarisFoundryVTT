## 1. Vorbereitung und Referenzen

- [x] 1.1 Run `npm install` before the test and pack workflow.
- [x] 1.2 Verify against Foundry API docs (v14) that the existing
      `ActiveEffect` and `Actor#createEmbeddedDocuments` integration needs no API
      change for these data-only sources.
- [x] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and
      record that no new helper is required for declarative compendium data.

## 2. Unit Tests

- [x] 2.1 Extend
      `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with exact
      source assertions for _Blitz dich find_ and _Fesselranken_, including the
      deliberate absence of _Dornenfessel_ behavior.
- [x] 2.2 Run the focused source-data test and confirm it fails before the
      missing source payloads are authored.

## 3. Compendium Source Data

- [x] 3.1 Author _Blitz dich find_ with the four-phase global `-2` modifier,
      `-1` Mächtige-Magie bonus, and existing target-MR marker retained.
- [x] 3.2 Author _Fesselranken_ with the agreed four-phase _Umklammern_
      equivalent: GS `0`, additive global `-4`, and `opposedEscape`; do not add
      _Dornenfessel_ or a new fixed-difficulty escape mode.
- [x] 3.3 Correct `docs/develop/pre-effect-coverage-gaps.md` to identify
      _Dämonenbann — Magie unterdrücken_ as already delivered and to remove it
      from the open Quick Wins.
- [x] 3.4 Run `npm run pack-all`.

## 4. E2E Tests

- [x] 4.1 Extend E2E-039 to assert that a successful target-MR-gated _Blitz
      dich find_ cast materializes its authored ActiveEffect while preserving the
      target-owned `MR + 1W20` assertion.
- [x] 4.2 Create E2E-045 for a successful selected-target _Fesselranken_ cast
      that observes its four-phase GS `0`, global `-4` ActiveEffect and visible
      `Befreiungsprobe` action.
- [x] 4.3 Run `node utils/foundry-lifecycle.mjs PackAndRestart`, then execute
      E2E-039, E2E-045, and the existing E2E-035 opposed-escape regression.

## 5. Final Validation and Handoff

- [x] 5.1 Run `npm test` and `npm run lint`.
- [x] 5.2 Review the diff against both delta specs and the explicit
      non-goals; ensure no processor, schema, sheet, or unrelated compendium data
      changed.
- [x] 5.3 Record the proposal self-review as PASS, PASS_WITH_NOTES, or BLOCK
      in `proposal.md` and resolve any BLOCK finding before apply.
- [x] 5.4 Commit only the change's source, tests, documentation, and OpenSpec
      artifacts after all required validation passes.
