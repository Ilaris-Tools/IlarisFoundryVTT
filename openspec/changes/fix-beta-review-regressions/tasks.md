## 1. API and source audit

- [x] 1.1 Verify against Foundry API docs (v14): updateActor hook userId, ChatMessage author/flags/create, Actor permissions, Item parent, Scene Region methods, and Roll messages.
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers and document the trusted requester boundary.

## 2. Unit Tests

- [x] 2.1 Update `scripts/combat/_spec/shared_dialog_helpers.test.js` with requirement-derived LEP subtraction/zero-floor and silent absent/NORMAL fallback cases; demonstrate failure before implementation.
- [x] 2.2 Update `scripts/combat/zones/_spec/zone-lifecycle.spec.js` for authenticated owner/source/draft/cast checks, forged payload and replay rejection, and valid creation; demonstrate failure before implementation.
- [x] 2.3 Update `scripts/effects/pre-effects/_spec/spell-spheres.spec.js` and request-hook tests for authenticated owner/source/cast checks and legacy socket rejection; demonstrate failure before implementation.

## 3. Implementation

- [x] 3.1 Restore the documented LEP healing and damage-type default behavior using existing shared helpers.
- [x] 3.2 Add authenticated Actor update request dispatch and successful cast evidence to supernatural rolls; remove privileged zone/sphere socket handlers.
- [x] 3.3 Validate zone drafts and persistent-zone requests against requester, source Item, selected form, cast evidence, and stored draft; reuse existing zone creation.
- [x] 3.4 Validate spell-sphere requests against requester, source Item Pre-Effect, and cast evidence; reuse existing sphere creation.

## 4. E2E Tests

- [x] 4.1 Add an authenticated player Zone cast and forged draft-data rejection to `e2e-059-authenticated-spell-requests`; rerun the existing E2E-038 Zone suite.
- [x] 4.2 Add an authenticated player sphere cast and replay rejection to `e2e-059-authenticated-spell-requests`; rerun the existing E2E-051 sphere suite.
- [x] 4.3 Extend the visible Balsam E2E flow for LEP healing; cover absent/NORMAL and unknown-key fallback with deterministic resolver tests, rerun the existing visible combat path, and record evidence and cleanup in `runtime-verification.md`.

## 5. Validation and handoff

- [x] 5.1 Run `npm install`, focused Jest, `npm test`, and `npm run lint`; diagnose any failing existing test before changing it.
- [x] 5.2 Use Foundry lifecycle `Status` and `Restart` before E2E, complete `runtime-verification.md`, and validate the OpenSpec change.
- [x] 5.3 Review the diff, document remaining limitations, and commit only this task's changes after required E2E passes.
