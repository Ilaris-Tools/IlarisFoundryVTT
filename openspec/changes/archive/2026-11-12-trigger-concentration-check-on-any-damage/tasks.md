## 1. Damage Event Eligibility

- [x] 1.1 Audit every `_applyDamageDirectly` caller and establish that any positive incoming damage roll triggers even when WS\* prevents a wound; zero damage does not enter as positive damage.
- [x] 1.2 Change damage application and concentration request inputs so any positive non-healing event requests a check, passing the pre-LEP threshold-derived wound count for difficulty and supporting zero wounds explicitly.
- [x] 1.3 Preserve one request per event, separate-hit independence, owner-event deduplication, and existing success/failure resolution, detonation, and exact cleanup behavior.
- [x] 1.4 Verify all Foundry API interactions against the Foundry v14 API documentation, including [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) updates and existing Hook use.
- [x] 1.5 Check https://foundryvtt.wiki/en/development/api for relevant existing `foundry.utils.*` helpers before introducing any utility; avoid adding one unless necessary.

## 2. Unit Tests

- [x] 2.1 Update `scripts/combat/_spec/shared_dialog_helpers.test.js`: replace incorrect no-prompt assertions for positive subthreshold damage in standard and LEP modes with one-prompt assertions at difficulty 16.
- [x] 2.2 Update `scripts/combat/_spec/shared_dialog_helpers.test.js`: cover zero damage, healing, and positive subthreshold damage targeting Erschöpfung.
- [x] 2.3 Update `scripts/combat/_spec/shared_dialog_helpers.test.js`: assert threshold-derived wound count modifiers are +4 each, including LEP mode, and retain independent prompts for separate events.
- [x] 2.4 Update `scripts/effects/_spec/concentration-lifecycle.spec.js`: accept an explicit zero-wound positive event; verify difficulties 16/20/24; retain owner-event deduplication, success continuity, and one-time failure detonation/cleanup.
- [x] 2.5 Run targeted unit tests and the full `npm test` suite; diagnose failures against the corrected requirement without weakening unrelated regression assertions.

## 3. E2E Tests

- [x] 3.1 Update `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` to replace the incorrect no-prompt expectation for positive subthreshold damage with one Willenskraft prompt and to retain a zero-damage/no-prompt control.
- [x] 3.2 Extend E2E-051 to verify failed disturbance detonates and cleans the associated sphere once, and separate positive damage events remain independent where deterministic fixture setup permits.
- [x] 3.3 Run E2E-051 in the isolated `ilaris-e2e-world-v14363-r1` world using the GM browser and existing fixture actors/tokens; record runtime outcome. No additional players or shared-code promotion are expected.

## 4. Final Review

- [x] 4.1 Review the diff against the concentration-lifecycle delta and confirm the prior `fix-concentration-disturbance-wound-threshold` wound-gated requirement and contradicted no-prompt test expectations are superseded rather than retained as desired behavior.
- [x] 4.2 Run `npm run lint` and confirm no compendium data changed; `npm run pack-all` is not applicable.

## 5. Missing Willenskraft fallback

- [x] 5.1 Specify and implement a GM-entered Probenwert for a missing Willenskraft skill, retaining wound-derived difficulty and normal success/failure resolution.
- [x] 5.2 Cover independent requests, unavailable GM, cancellation and chosen value with focused unit tests.
- [x] 5.3 Verify the visible GM input and resulting checks, including distinct hits and cancellation, in Foundry; record the result.
- [x] 5.4 Re-run relevant unit suite and lint after the fallback, and review the complete change.
- [x] 5.5 Route unowned instant spell damage to an authorized executor, preserving synthetic token identity, distinct hits, and elemental-side-effect suppression; add regression coverage.
- [x] 5.6 Resolve routed unlinked Tokens from their originating scene and reject missing Tokens without falling back to a world Actor; cover a client viewing a different scene.
- [x] 5.7 Resolve legacy resistance-card Actor UUIDs off-scene only after checking their Token identity, and retain the recovered scene for routed damage.
