## 1. API and behavior audit (completed duration-end phase, commit `55f202c3`)

- [x] 1.1 Verify against Foundry API docs (v14) the `combatTurn`, `combatRound`, `updateCombat`, and `updateActor` Hook signatures and relevant Actor/Scene/ActiveEffect document methods.
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and retain existing `getProperty`, `deepClone`, and `randomID` use.
- [x] 1.3 Trace the natural owner-turn expiry and concentration cleanup call paths, documenting the behavior before the concentration-loss correction.

## 2. Runtime implementation (completed duration-end phase)

- [x] 2.1 Connect natural `spellSphereMarker` expiry to the existing GM-authoritative `detonateSpellSphere` service without deleting the Token first.
- [x] 2.2 Keep missing/spent sphere cleanup idempotent and ordinary summoned-Actor/Item expiry unchanged.

## 3. Unit Tests (completed duration-end phase)

- [x] 3.1 Extend `scripts/effects/_spec/combat-turn-hooks.spec.js` for natural sphere expiry versus ordinary summon and concentration cleanup.
- [x] 3.2 Extend `scripts/effects/pre-effects/_spec/spell-spheres.spec.js` for one explosion, radial application, absent Token, prior manual detonation, and race-safe cleanup.
- [x] 3.3 Run `npm install` before testing, then `npm test` and `npm run lint`.

## 4. E2E Tests (completed duration-end phase)

- [x] 4.1 Run `node utils/foundry-lifecycle.mjs Restart` and `Status`, then extend and run `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` for expiration after two caster owner turns, one explosion, and no orphan documents.
- [x] 4.2 Re-run the deliberate-detonation and concentration-cleanup paths in that same case; diagnose any failure without skipping or weakening tests.

## 5. Handoff (completed duration-end phase)

- [x] 5.1 Review only this change's diff and commit after the required E2E passes.

## 6. Concentration-loss API and behavior audit

- [x] 6.1 Recheck Foundry v14 `updateActor`/`updateCombat` Hook signatures and Actor, ActiveEffect, Scene, and Token document update/deletion methods; check foundryvtt.wiki and `foundry.utils.*` helpers before adding a request mechanism.
- [x] 6.2 Trace `interruptConcentration` from ordinary skill rolls, new spell casts, and failed Willenskraft disturbance on GM and player clients. Record exact concentration provenance and demonstrate how the GM blast can finish before marker/Token deletion.

## 7. Unit Tests — write failing cases before implementation

- [x] 7.1 Extend `scripts/effects/_spec/concentration-lifecycle.spec.js` for one authored blast before matching document deletion, cleanup of other artifacts in the same application, preservation of unrelated applications, and missing/spent sphere fallback. Verify the new assertions fail against commit `55f202c3` before changing runtime code.
- [x] 7.2 Add authenticated player-to-GM initiation and overlapping deliberate/concentration-loss cases to the concentration lifecycle tests; rerun the existing spell-sphere and timing tests for one Roll, radial damage/side effect, and idempotent Actor/Token/marker cleanup.

## 8. Runtime implementation

- [x] 8.1 Make concentration interruption request the existing GM-authoritative sphere detonation before deleting that application's marker or Token. Await or delegate player-originated requests through a Foundry-authenticated path so the blast sees the live Token; do not trust a payload-supplied user ID.
- [x] 8.2 Preserve exact-provenance cleanup of other concentration artifacts, missing/spent sphere fallback, ordinary summon expiry, and once-only behavior when interruption races with deliberate detonation or natural expiry.

## 9. E2E Tests

- [x] 9.1 Extend `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` so a visible ordinary skill roll interrupts concentration and causes exactly one radial blast at the current sphere Token location, with exact damage/chat and no orphan Actor/Token/marker. Exercise the player-owned caster request path.
- [x] 9.2 Cover failed Willenskraft disturbance with a deterministic fixture; retain and rerun deliberate and two-owner-turn duration-end paths. Use exact test-owned IDs and `finally` cleanup; do not skip, weaken, or add fixed waits.

## 10. Validation and handoff for concentration-loss correction

- [x] 10.1 Run `npm install` before the new test/build cycle, then focused unit tests, `npm test`, and `npm run lint`.
- [x] 10.2 Run `node utils/foundry-lifecycle.mjs Restart` and `Status`, then the updated E2E-051 case in the dedicated world; diagnose any failure and revalidate after fixes.
- [x] 10.3 Revise `runtime-verification.md` so concentration interruption is a blast case, record the final GM/player live evidence and exact cleanup, and remove superseded no-blast conclusions.
- [x] 10.4 Review only this correction's diff and commit after the required E2E passes; keep unrelated user files out of the commit.
