## 1. API and behavior audit

- [ ] 1.1 Verify against Foundry API docs (v14) the `combatTurn`, `combatRound`, `updateCombat`, and `updateActor` Hook signatures and relevant Actor/Scene/ActiveEffect document methods.
- [ ] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and retain existing `getProperty`, `deepClone`, and `randomID` use.
- [ ] 1.3 Trace the natural owner-turn expiry and concentration cleanup call paths, documenting how only the former requests detonation.

## 2. Runtime implementation

- [ ] 2.1 Connect natural `spellSphereMarker` expiry to the existing GM-authoritative `detonateSpellSphere` service without deleting the Token first.
- [ ] 2.2 Keep missing/spent sphere cleanup idempotent and ordinary summoned-Actor/Item expiry unchanged.

## 3. Unit Tests

- [ ] 3.1 Extend `scripts/effects/_spec/combat-turn-hooks.spec.js` for natural sphere expiry versus ordinary summon and concentration cleanup.
- [ ] 3.2 Extend `scripts/effects/pre-effects/_spec/spell-spheres.spec.js` for one explosion, radial application, absent Token, prior manual detonation, and race-safe cleanup.
- [ ] 3.3 Run `npm install` before testing, then `npm test` and `npm run lint`.

## 4. E2E Tests

- [ ] 4.1 Run `node utils/foundry-lifecycle.mjs Restart` and `Status`, then extend and run `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` for expiration after two caster owner turns, one explosion, and no orphan documents.
- [ ] 4.2 Re-run the deliberate-detonation and concentration-cleanup paths in that same case; diagnose any failure without skipping or weakening tests.

## 5. Handoff

- [ ] 5.1 Review only this change's diff and commit after the required E2E passes.
