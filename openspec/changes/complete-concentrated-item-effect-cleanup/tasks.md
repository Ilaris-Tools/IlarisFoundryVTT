## 1. API and Dependency Checks

- [x] 1.1 Sync `add-item-target-pre-effects` before this change is archived; verify its `item-target-pre-effects` base capability exists in main specs.
- [x] 1.2 Verify against Foundry API docs (v14): Item effect collection, Item/Actor `deleteEmbeddedDocuments`, Scene Token Actor access, and the `updateActor` Hook signature.
- [x] 1.3 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers and reuse the lifecycle's existing collection/provenance helpers where suitable.

## 2. Lifecycle Implementation

- [x] 2.1 Extend concentrated-application discovery through effects on every owned Item reached by `allActors()`; match exact caster UUID and application ID.
- [x] 2.2 Delete matching Item-owned ActiveEffects through their Item before deleting any whole summoned Item; preserve unrelated Item effects and source data.
- [x] 2.3 Confirm existing subsequent-cast, skill-roll, damage-disturbance, sphere, and in-flight interruption paths all reach the new cleanup without a new Hook or spell-specific branch.

## 3. Unit Tests

- [x] 3.1 Update `scripts/effects/_spec/concentration-lifecycle.spec.js` with Item-only discovery and interruption, realistic embedded effect collections, and observable Item deletion calls.
- [x] 3.2 In the same spec, cover mixed artifacts, two applications on one Item, both `transfer` values, Token-backed Actor traversal, repeated cleanup, and preserved unrelated effects/Items without weakening existing cases.
- [x] 3.3 Run `npm install`, focused unit tests, `npm test`, and `npm run lint`; diagnose implementation versus existing test expectations before changing assertions.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-048-concentration-lifecycle/` (or a scoped adjacent case) with a test-owned concentrated Item effect, interruption by another cast and failed disturbance, Item preservation, prepared-value restoration, and cast isolation.
- [x] 4.2 Run Foundry `Status` and `Start`/`Restart` as needed with `utils/foundry-lifecycle.mjs`, then run the changed case and E2E-049/E2E-053; record observed results using the runtime-verification workflow.

## 5. Review

- [x] 5.1 Review the diff for unrelated Item deletion, data migration, and test weakening; update docs only where behavior changed, then complete the repository's Git handoff after required E2E passes.
