## 1. Resource and lifecycle audit

- [x] 1.1 Verify current held Actor energy and bound-capacity calculations, existing summon binding and item-target application/release/replacement paths; review both stacking modes, user permissions and legacy effects.
- [x] 1.2 Verify Foundry v14 Actor, Item, ActiveEffect, document Hooks and `foundry.utils.*` APIs and community wiki helpers; design an authorized recoverable release path.
- [x] 1.3 Confirm normal cost versus bound amount, capacity, and Blutmagie / Verbotene Pforten behavior from current rules and record explicit manual limits where not safely supported.

## 2. Unit Tests

- [x] 2.1 First extend `scripts/effects/pre-effects/_spec/item-target-effects.spec.js` and relevant cost/resource tests for one reservation per multi-effect application, gAsP/gKaP, normal costs, failure, release, replacement, concurrency, ownership, unsupported Actors and legacy effects.
- [x] 2.2 Preserve the regressions in `scripts/effects/pre-effects/_spec/summoned-creatures.spec.js`; establish relevant pre-fix failures before implementation.

## 3. Implementation and data

- [x] 3.1 Extend the structured item-target payload and user-facing editor/summary with explicit bound-resource configuration and provenance, following the UI acceptance contract.
- [x] 3.2 Reuse or extract shared binding lifecycle behavior; bind on the caster only after a supported successful application and release exactly once on the defined endings without orphaning or refunding current energy.
- [x] 3.3 Configure Bannschwert, Brazoraghs Hieb and Waffenweihe source Pre-Effects; preserve other source fields and document unsupported or legacy handling.
- [x] 3.4 Run `npm run pack-all` after `_source/` changes and `PackAndRestart` the isolated Foundry world before E2E.

## 4. E2E Tests

- [x] 4.1 Extend `e2e/cases/e2e-049-weapon-enchantments/e2e-049-weapon-enchantments.spec.ts` and `e2e/cases/e2e-058-beta-spell-liturgy-coverage/e2e-058-beta-spell-liturgy-coverage.spec.ts`, and cover Waffenweihe, through visible casting and `Bindung lösen`.
- [x] 4.2 Verify actual current/max/bound resources and effect groups through GM/player ownership, recast, cleanup and supported failure cases; restore exact Actor resources, effects, Items and settings and capture screenshots/console diagnostics.

## 5. Final validation

- [x] 5.1 Run `npm install`, focused tests, `npm test` and `npm run lint`; review existing test changes for behavioral justification and audit the final spec, data and diff.
