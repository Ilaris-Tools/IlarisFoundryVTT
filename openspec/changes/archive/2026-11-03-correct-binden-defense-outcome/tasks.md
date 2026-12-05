## 1. Rule and API audit

- [x] 1.1 Verify against Foundry API docs (v14): `Actor.createEmbeddedDocuments`, ActiveEffect ownership, and Combat initiative access.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; retain the shared maneuver dispatcher.
- [x] 1.3 Compare Binden `probe: VT -X`, text, legacy modifier, and Pre-Effect; identify whether screenshot duplicate rows represent saved effects or repeat dispatch.

## 2. Implementation

- [x] 2.1 Correct the defender-wins dispatch target to the attacking Actor while retaining defender source, defense roll, and X input.
- [x] 2.2 Keep the immediate defender `VT -X` cost and ensure exactly one continuing attacker effect per successful defense.
- [x] 2.3 Audit Binden `_source/`; no duplicate data was found, so no source edit or pack is needed.
- [x] 2.4 Route cross-owner successful-defense effects to the GM using linked attack and defense roll messages; validate source ownership, canonical maneuver, target, result, and one-time consumption.
- [x] 2.5 Preserve critical and fumble flags on the live defense result so client and GM outcomes agree.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/combat/_spec/angriff.spec.js` through defender-wins resolution, asserting target/source and one dispatch.
- [x] 3.2 Preserve the failed-defense no-effect path and assert the separate immediate cost in the player-driven E2E case.
- [x] 3.3 Test forged, mismatched, and concurrent replayed defense evidence through the GM handler.

## 4. E2E Tests

- [x] 4.1 Extend `e2e-035-maneuver-pre-effects` to use a real Binden defense dialog and inspect both Actors after the outcome.
- [x] 4.2 Verify the attacker's continuing VT penalty expires at the specified initiative phase and no continuing defender effect exists.

## 5. Validation

- [x] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [x] 5.2 Use lifecycle `Status` plus `Restart` or `PackAndRestart`; run focused E2E with deterministic actor and combat teardown.
- [x] 5.3 Review diff and regression evidence; commit only task-owned files after E2E passes.
