## Context

The published E2E world is persistent, while multi-test files reuse one Foundry page. `assertE2EBaseline` currently verifies existence/ownership, not mutable Actor state. E2E-035 resets only `system.abgeleitete.asp_stern`; it can leave or inherit other roll inputs and changes `CONFIG.Dice.randomUniform` without a guaranteed restore. Its Skelettarius test waits for a Token without first proving the cast succeeded. E2E-038 removes flagged zone documents but the Pestgestank case uses a 250 ms sleep before target resolution; a prior mismatch has not been diagnosed. The observed `-36` Wunden/Furcht modifier is wrong, but its source is not yet proven.

## Goals / Non-Goals

**Goals:** Scoped canonical preconditions for every stateful E2E case, deterministic cleanup, failure diagnostics, identification and correction of the negative modifier's source, and order-independent Skelettarius/Pestgestank tests.

**Non-Goals:** Resetting the whole world per test, changing runner retries/timeouts, hiding failed casts, broad spell-rule changes, or removing per-file session reuse.

## Decisions

1. **Use declared resources, not a global world wipe.** Each case declares the Actors, settings, scene documents, chat and browser overrides it mutates. Shared helpers perform a pre-test verification against a canonical baseline or test-owned markers, capture permitted changes, and restore/verify in `finally`/`afterEach`. A snapshot from an already dirty world cannot define the expected baseline. An interrupted run is recovered only for identifiable test-owned documents; unexplained changes fail early with a precise diff. Alternative rejected: delete all world documents before each case, which destroys the versioned baseline and masks pollution.
2. **Audit all stateful cases incrementally within this change.** Inventory every E2E case's writes, add a case-specific contract, and migrate common patterns into `e2e/shared/`. Keep harmless read-only cases light. Cleanup errors must not be swallowed where they would let later cases run dirty. Alternative rejected: a helper used only by E2E-035, which would leave the same class of order-dependent failures elsewhere.
3. **Diagnose roll inputs before correcting Skelettarius.** Capture source health/fear values, applicable Active Effects, derived roll modifiers, cast result and message content before and after setup. Compare the published baseline and relevant roll-calculation tests/specs. If pollution causes `-36`, restore its source and add a precondition; if an incorrect calculation persists on a clean baseline, update the proposal/design/spec scope before changing production code. Require a successful cast before Token assertion. Alternative rejected: forcing a higher random roll or changing the expected token count.
4. **Instrument zone membership before changing waits or target resolution.** On failure record created Token IDs, scene Token documents, canvas placeables, Region membership and `TokenDocument.testInsideRegion` results. Once the causal state transition is known, wait for that observable state or fix proven production behavior. Do not assume `region.tokens` is always more current than canvas geometry. Alternative rejected: longer fixed sleeps/retries.
5. **Guard effect-owned physical exertion.** Full-suite E2E-031 revealed a production defect: `Math.max(1, Number(data.interval) || 0)` converts missing/zero intervals on ordinary Active Effects to interval 1. After a combat roll, `resolvePhysicalExertion` updates the shared hero's exhaustion, independently of the test's temporary effect cleanup. Require a finite, positive configured interval before advancing an effect; keep the existing configured interval/progress behavior. This remains data-driven, not a spell-name check: Corpofesso-like effects opt in through the interval. DOT-typed changes keep their separate owner-turn processing and do not implicitly opt in to physical exertion. The regression test must fail first. Alternative rejected: resetting the hero to zero after E2E-031, which would conceal incorrect game behavior.

## API Surface

- Foundry v14 classes used, not extended: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) (`update`, `createEmbeddedDocuments`, `deleteEmbeddedDocuments`), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) (`createEmbeddedDocuments`, `deleteEmbeddedDocuments`), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) (`testInsideRegion`), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) (`tokens`), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) (`deleteDocuments`), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) (`deleteDocuments`). `game.settings.get/set` and `CONFIG.Dice.randomUniform` are examined only in E2E runtime.
- Hook events: the existing system-specific `Ilaris.completedActivity` callback is registered through documented [Hooks.on](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html) and updates the Actor through documented [`Actor.update`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). No Hook signature or registration changes are needed; the fix is confined to effect qualification.
- `foundry.utils.*`: no helper committed to yet. Check the [official utilities module](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [community wiki](https://foundryvtt.wiki/en/development/api) for `deepClone`/document patterns before replacing current snapshot cloning; prefer document `toObject()` for source state and avoid inventing a utility.

## Testing Strategy

- Pure comparison/ownership helpers (if extracted) get unit tests for clean/dirty baseline, precise mismatch paths and failed-cleanup propagation. Use the repository's pure-function Jest pattern, without mocking system-internal modules.
- E2E-035 verifies canonical caster inputs, cast success, summoned Token and restored Actor/setting/random source; E2E-038 verifies membership/geometry readiness and exact inside/outside targets. Add a safe dirty-state recovery case where test-owned markers permit it.
- The physical-exertion regression covers ordinary/empty/zero-interval Active Effects plus existing valid Corpofesso intervals; E2E-031 followed by E2E-032 verifies the canonical hero remains unchanged after a combat-dialog interaction.
- Run targeted isolated repeats, alternating/order-varied focused cases, and the serial full suite. Preserve screenshots/traces and state diagnostics on a failure. A pass produced only by retrying is not acceptance.

## Risks / Trade-offs

- **Broad case audit may expose old pollution** → inventory writes first and migrate case by case, with a clear baseline discrepancy report rather than destructive cleanup.
- **Snapshot-based restore can capture a dirty initial value** → verify against the published canonical baseline before snapshotting, and distinguish expected case-local mutations from unknown state.
- **Teardown may fail after a browser disconnect** → pre-clean only marked test-owned resources next run; report unrecoverable Actor/setting drift instead of silently continuing.
- **Zone mismatch may be production-side** → preserve diagnostic evidence; update scope and regression tests before altering `resolveZoneTargets`.

## Migration Plan

No persisted schema or compendium migration. Land shared helpers, then case-specific adoption; roll back by reverting the E2E helper/case changes. Any independently proven production defect requires explicit spec/design review and a separate rollback assessment.

## Open Questions

- Which persisted Actor field, Active Effect or calculation contributes the `-36` modifier on a clean published baseline? Diagnose in apply; do not guess in this proposal.
- Does the Pestgestank mismatch arise from canvas synchronization, Region membership, test geometry, or stale test-owned documents? Capture failure state before selecting a remedy.
