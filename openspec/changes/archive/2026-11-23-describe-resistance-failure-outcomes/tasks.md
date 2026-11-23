## 1. Audit and design

- [x] 1.1 Trace target-owned prompt creation, explicit success/failure selection, side-effect application, manual decisions, whisper visibility and event deduplication; catalog actual supported/unknown result forms and existing summary utilities.
- [x] 1.2 Verify against Foundry API docs (v14) for `ChatMessage`, `Actor`, `renderChatMessageHTML` hook signature and HTML escaping; check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.3 Document the UI contract and a runtime-verification checklist covering source heading, success/failure lines, button order, resolved message, table-managed effects, both themes when relevant, exact cleanup and screenshots.

## 2. Unit Tests

- [x] 2.1 Extend `scripts/effects/pre-effects/_spec/resist-handler.spec.js` first for explicit/inherited/diminished success and failure, unknown/mixed results, escaped custom labels, manual GM decisions and unchanged routing; demonstrate the relevant pre-fix failures.
- [x] 2.2 Extend `scripts/combat/zones/_spec/zone-lifecycle.spec.js` and `scripts/effects/_spec/elemental-side-effects.spec.js` as appropriate for flame-wall KO/Nachbrennen, Aeolitus base/Sturm, configured labels and one outcome per event; retain all existing behavioral checks.
- [x] 2.3 Cover duplicate clicks, cancelled rolls, application failure and partial/manual outcomes so reporting never falsely states that an effect succeeded.

## 3. Implementation

- [x] 3.1 Reuse result-selection semantics and existing label/summary utilities to derive safe, structured descriptions from the effective payload, including authoritative configured side-effect names and truthful unknown fallbacks.
- [x] 3.2 Render success and failure in the existing prompt in the documented order; distinguish manual displacement from automatically applied conditions and escape all dynamic text without changing game mechanics.
- [x] 3.3 Report the handled result once after resolution using the existing event, recipient and permission flow; handle unknown, partial, failed or cancelled applications truthfully and avoid duplicate or contradictory messages.
- [x] 3.4 If any `_source/` compendium files must change, run `npm run pack-all` and `PackAndRestart` before browser tests; otherwise restart the isolated Foundry client after code/template changes.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-048-wall-of-flames-zone/e2e-048-wall-of-flames-zone.spec.ts` to verify visible failure and success communications, actual Nachbrennen application only on failure, unchanged single resistance prompt and routed recipients.
- [x] 4.2 Extend `e2e/cases/e2e-038-spell-zone-lifecycle/e2e-038-spell-zone-lifecycle.spec.ts` and `e2e/cases/e2e-042-ballistic-spell-resolution/e2e-042-ballistic-spell-resolution.spec.ts` for selected base/Sturm consequences, GM-managed displacement and the existing defense-before-resistance flow.
- [x] 4.3 Use GM and player clients in an isolated Foundry baseline; capture and inspect prompt/result screenshots, verify console diagnostics, and restore exact permissions, settings and test-owned documents.

## 5. Final validation

- [x] 5.1 Run `npm install`, relevant unit tests, `npm test`, `npm run lint`, and the required E2E cases; explain any existing-test changes against intended behavior rather than weakening assertions.
- [x] 5.2 Audit the final diff, data visibility, unsupported/manual boundaries and all delta requirements; record runtime evidence and remaining limitations.
