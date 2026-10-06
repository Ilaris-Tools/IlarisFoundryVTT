## 1. API and Data Contract Checks

- [ ] 1.1 Verify against Foundry API docs (v14): ActiveEffect changes, Roll evaluation, Actor updates, ChatMessage creation, and `combatTurn`/`combatRound`/`updateCombat` Hook signatures.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; inspect the configured damage-type registry and reuse `resolveDamageType` rather than duplicating it.
- [ ] 1.3 Confirm `system.gesundheit.erschoepfung` in the Actor model and inspect existing saved DOT keys and type assignments before altering compatibility behavior.

## 2. DOT Implementation

- [ ] 2.1 Extend DOT discovery to exact wound, singular exhaustion, and legacy plural exhaustion keys; reject unsupported health/nested keys.
- [ ] 2.2 Validate damage-type existence, non-healing behavior, and key/pool agreement before rolling or applying a tick; allow the established PROFAN default only for compatible wound DOTs.
- [ ] 2.3 Reuse `_applyDamageDirectly` for valid finite and infinite ticks, keep their timing unchanged, and make the supplemental German source message report rolled typed damage without claiming the number of applied health points.
- [ ] 2.4 Validate source DOT key/type pairs during Pre-Effect materialization; preserve valid legacy plural data without rewriting its Item source.

## 3. Unit Tests

- [ ] 3.1 Update `scripts/effects/_spec/active-effect-timing.test.js` or a focused adjacent spec for exact key discovery, both exhaustion spellings, valid typed damage, mismatch/unknown/healing rejection, invalid formula, and truthful source chat.
- [ ] 3.2 Update `scripts/effects/_spec/combat-turn-hooks.spec.js` for valid finite and infinite exhaustion ticks while preserving existing owner-turn and Zone timing assertions.
- [ ] 3.3 Update `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js` for valid/mismatched DOT source materialization and source preservation.
- [ ] 3.4 Run `npm install`, focused unit tests, `npm test`, and `npm run lint`; preserve intentional regression assertions.

## 4. E2E Tests

- [ ] 4.1 Add a deterministic test-owned exhaustion DOT case to the relevant timing E2E file; confirm one forward owner turn changes exhaustion rather than wounds and that chat identifies rolled typed damage.
- [ ] 4.2 Start or restart Foundry through `utils/foundry-lifecycle.mjs`, run the new case plus E2E-041 Pandämonium and passive-Zone timing regression cases, and record runtime evidence and cleanup.

## 5. Review

- [ ] 5.1 Review changed behavior against the delta specs, confirm no compendium `_source/` rewrite or weakened tests, and complete Git handoff after required E2E passes.
