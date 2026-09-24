## 1. Preparation

- [x] Trace `scripts/effects/opposed-escape.js` from effect creation through the
      `Ilaris.postSkillRoll` resolution branch and record the existing duplicate-
      resolution guard.
- [x] Verify Foundry v14 `ActiveEffect`, `Actor#deleteEmbeddedDocuments`, and
      `Roll` API signatures; check the Foundry community wiki for an existing
      documented embedded-effect/damage helper before adding one.
- [x] Run `npm install` before test or build work.

## 2. Unit Tests

- [x] Extend `scripts/effects/_spec/opposed-escape.spec.js` with a failed
      countercheck that evaluates one `failureDamage` payload, calls the shared
      damage path once, and preserves the restraint.
- [x] Add a successful countercheck regression proving the restraint is deleted
      and the damage path is never called.
- [x] Add absent/malformed-payload coverage proving pre-existing ordinary
      escapes remain a no-damage failure path.

## 3. Implementation and Data

- [x] Add a narrow `ilarisEnding.failureDamage` normalizer to the existing
      `opposedEscape` metadata flow; reject unsupported arbitrary operations.
- [x] Resolve the normalized payload only after a failed countercheck and before
      the attempt is marked complete, reusing the shared damage/wound/chat path.
- [x] Preserve current success deletion and idempotence behavior for repeated
      clicks or hook delivery.
- [x] Author _Dornenfessel_ with its `2W6` payload in the source pack, then run
      `npm run pack-all`.

## 4. E2E Tests

- [x] Extend E2E-045 (or create its focused successor) in the GM/target world:
      failed target countercheck deals damage once and leaves the effect active.
- [x] In the same deterministic setup, verify a successful target countercheck
      removes the effect without damage after `PackAndRestart`.

## 5. Validation and Handoff

- [x] Run `npm test`, `npm run lint`, `git diff --check`, and the focused E2E
      case; diagnose regressions rather than weakening existing assertions.
- [x] Review only scoped source, resolver, tests, pack output, and OpenSpec
      files; commit the completed change with a concise imperative message.
