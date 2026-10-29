## 1. API and wording

- [ ] 1.1 Verify against Foundry API docs (v14): `Actor.update`, `ChatMessage.create`, and ApplicationV2 template context.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; reuse the damage-type behavior resolver.
- [ ] 1.3 Confirm German singular/plural wording for Wunden, Erschöpfung, and LEP across current healing types.

## 2. Implementation

- [ ] 2.1 Add a pool-aware healing message formatter and use it in the shared damage/healing path without changing calculations.
- [ ] 2.2 Render the resolved target MR as “Magieresistenz des Ziels: N” in the supernatural dialog while retaining numeric challenge data.

## 3. Unit Tests

- [ ] 3.1 Extend the shared-dialog helper `_spec/` tests for both healing pools, singular/plural, LEP wording, and unchanged health values.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e-030-pre-effect-healing` to assert wound/exhaustion chat nouns and actual pool changes.
- [ ] 4.2 Extend `e2e-039-target-magic-resistance` to assert the final target-owned label and unchanged cast difficulty.

## 5. Validation

- [ ] 5.1 Run `npm install`, `npm test`, and `npm run lint`.
- [ ] 5.2 Use lifecycle `Status` and `Restart`; run focused E2E as GM and target player.
- [ ] 5.3 Review diff and test integrity; commit only task-owned files after E2E passes.
