## 1. API and shared workflow

- [x] 1.1 Apply `codify-pre-effect-authoring-knowledge` first; verify `Item.update`, `ItemSheetV2` actions, and `ClientSettings.get` against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Extract reusable LLM request/review orchestration from the supernatural Item sheet without weakening its spell-specific contract.

## 2. Maneuver proposal

- [x] 2.1 Add a maneuver-specific prompt and constrained validator for `system.preEffects`, supported activation, target direction, and meaningful outcomes.
- [x] 2.2 Add the GM-only action and existing review partial to `ManoeverSheet`; place the maneuver label before Automation and retain cancel/stale-Item protection.
- [x] 2.3 Accept only reviewed Pre-Effects through `Item.update`; leave `system.input`, `system.modifications`, and other fields unchanged. Verify against Foundry API docs (v14) and check foundryvtt.wiki for relevant `foundry.utils.*` helpers.

## 3. Unit Tests

- [x] 3.1 Test maneuver context and supported/ambiguous triggers in the dedicated `llm-maneuver-pre-effect.spec.js` and maneuver sheet specs.
- [x] 3.2 Test Item-type separation, target direction, forbidden spell fields, no-op and stale proposals in `llm-maneuver-pre-effect.spec.js`.
- [x] 3.3 Extend `scripts/items/sheets/_spec/manoever.spec.js` and existing supernatural sheet tests for GM visibility, selective persistence, and spell regression.

## 4. E2E Tests

- [x] 4.1 Extend E2E-059 or add a maneuver-focused browser case for GM proposal, accept/reopen, cancel, player denial, and inclusion of maneuver patterns without spell-only guidance.
- [x] 4.2 Extend E2E-035 with a generated Binden-style defense effect that penalizes the attacker after a winning defense, not the defender; restore actor and Item snapshots.

## 5. Validation and handoff

- [x] 5.1 Run `npm install`, `npm test`, `npm run lint`, strict OpenSpec validation, and lifecycle/E2E tests in an isolated baseline world.
- [x] 5.2 Review diff, test integrity, and consistency with the shared skill patterns; commit only task-owned files after E2E passes.
