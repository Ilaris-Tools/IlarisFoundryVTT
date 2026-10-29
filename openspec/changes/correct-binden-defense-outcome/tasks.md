## 1. Rule and API audit

- [ ] 1.1 Verify against Foundry API docs (v14): `Actor.createEmbeddedDocuments`, ActiveEffect ownership, and Combat initiative access.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; retain the shared maneuver dispatcher.
- [ ] 1.3 Compare Binden `probe: VT -X`, text, legacy modifier, and Pre-Effect; identify whether screenshot duplicate rows represent saved effects or repeat dispatch.

## 2. Implementation

- [ ] 2.1 Correct the defender-wins dispatch target to the attacking Actor while retaining defender source, defense roll, and X input.
- [ ] 2.2 Keep the immediate defender `VT -X` cost and ensure exactly one continuing attacker effect per successful defense.
- [ ] 2.3 Update Binden `_source/` only if the data audit proves a duplicate; if changed, run `npm run pack-all`.

## 3. Unit Tests

- [ ] 3.1 Extend `scripts/combat/_spec/angriff.spec.js` through actual defender-wins resolution, asserting target/source and one dispatch.
- [ ] 3.2 Retain separate assertions for the current defense maneuver cost and failed-defense no-effect path.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e-035-maneuver-pre-effects` to use a real Binden defense dialog and inspect both Actors after the outcome.
- [ ] 4.2 Verify the attacker's continuing VT penalty expires at the specified initiative phase and no continuing defender effect exists.

## 5. Validation

- [ ] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [ ] 5.2 Use lifecycle `Status` plus `Restart` or `PackAndRestart`; run focused E2E with deterministic actor and combat teardown.
- [ ] 5.3 Review diff and regression evidence; commit only task-owned files after E2E passes.
