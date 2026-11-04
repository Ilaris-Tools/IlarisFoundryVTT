## 1. Damage Event Eligibility

- [ ] 1.1 Audit every `_applyDamageDirectly` caller and establish that its damage amount is after attack armor mitigation; ensure fully absorbed hits do not enter as positive damage.
- [ ] 1.2 Change damage application and concentration request inputs so any positive non-healing event requests a check, passing the pre-LEP threshold-derived wound count for difficulty and supporting zero wounds explicitly.
- [ ] 1.3 Preserve one request per event, separate-hit independence, owner-event deduplication, and existing success/failure resolution, detonation, and exact cleanup behavior.
- [ ] 1.4 Verify all Foundry API interactions against the Foundry v14 API documentation, including [`Actor`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) updates and existing Hook use.
- [ ] 1.5 Check https://foundryvtt.wiki/en/development/api for relevant existing `foundry.utils.*` helpers before introducing any utility; avoid adding one unless necessary.

## 2. Unit Tests

- [ ] 2.1 Update `scripts/combat/_spec/shared_dialog_helpers.test.js`: replace incorrect no-prompt assertions for positive subthreshold damage in standard and LEP modes with one-prompt assertions at difficulty 16.
- [ ] 2.2 Update `scripts/combat/_spec/shared_dialog_helpers.test.js`: cover zero damage, healing, fully armor-absorbed/no-positive-application control, and positive damage targeting Erschöpfung.
- [ ] 2.3 Update `scripts/combat/_spec/shared_dialog_helpers.test.js`: assert threshold-derived wound count modifiers are +4 each, including LEP mode, and retain independent prompts for separate events.
- [ ] 2.4 Update `scripts/effects/_spec/concentration-lifecycle.spec.js`: accept an explicit zero-wound positive event; verify difficulties 16/20/24; retain owner-event deduplication, success continuity, and one-time failure detonation/cleanup.
- [ ] 2.5 Run targeted unit tests and the full `npm test` suite; diagnose failures against the corrected requirement without weakening unrelated regression assertions.

## 3. E2E Tests

- [ ] 3.1 Update `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` to replace the incorrect no-prompt expectation for positive subthreshold damage with one Willenskraft prompt and to retain a zero-damage/no-prompt control.
- [ ] 3.2 Extend E2E-051 to verify failed disturbance detonates and cleans the associated sphere once, and separate positive damage events remain independent where deterministic fixture setup permits.
- [ ] 3.3 Run E2E-051 in the isolated `ilaris-e2e-world-v14363-r1` world using the GM browser and existing fixture actors/tokens; record runtime outcome. No additional players or shared-code promotion are expected.

## 4. Final Review

- [ ] 4.1 Review the diff against the concentration-lifecycle delta and confirm the prior `fix-concentration-disturbance-wound-threshold` wound-gated requirement and contradicted no-prompt test expectations are superseded rather than retained as desired behavior.
- [ ] 4.2 Run `npm run lint` and confirm no compendium data changed; `npm run pack-all` is not applicable.
