# Review handoff: `feature/effect-extension-2` against `develop`

Date: 2026-10-06

Reviewed head: `707643753c299fdb8ab5fbd29f7ee27f80ad4922`

Base: local `develop` at `e97ba2306f82a1496439af1e3d7d77d20d0639e4`

Status: **needs-review**

Reviewer gate: **BLOCK** for the two functional gaps below. This gate does not apply to the deferred release notice.

## Handoff contract

| Field      | Handoff                                                                                                                                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Objective  | Resolve the confirmed cross-feature effect lifecycle gaps, restore deterministic E2E assertions, and prepare the branch for another risk-based review.                                                                                                         |
| Context    | The branch adds Pre-Effects, zones, summons, concentration, semantic modifiers, and Item-owned Active Effects. The comparison contains 964 changed files; this review concentrates on changed effect lifecycles, relevant E2E edits, and their specifications. |
| Artifacts  | This review document. The implementation paths and relevant specs are linked under each finding. No implementation or release text is changed by this handoff.                                                                                                 |
| Validation | Follow the finding-specific tests below, then the repository's `AGENTS.md` and Foundry runtime-verification workflow.                                                                                                                                          |
| Status     | `needs-review`: implementation and independent review remain.                                                                                                                                                                                                  |

The review is intentionally risk based rather than a line-by-line audit of all 964 changed files. Do not interpret the absence of a finding as proof that every spell source or E2E case was inspected.

## Priority 1 — Concentration does not clean up Item-owned effects

**Evidence.** `createItemTargetEffects` copies the cast's concentration provenance into the flags of the Item-owned effects (`scripts/effects/pre-effects/item-target-effects.js`, around lines 135–182). The caster's active application IDs are discovered by `matchingApplicationIds` in `scripts/effects/concentration-lifecycle.js` (lines 46–66). It checks Actor-owned effects and the Items themselves, but does not descend into `item.effects`. The deletion path in the same file (lines 125–154) likewise deletes Actor-owned effects and whole summoned Items but no effects embedded in an existing Item. The Item-target processor passes concentration to this creator (`scripts/effects/pre-effects/pre-effects-processor.js`, around lines 352–367).

**Observable consequence.** A spell authored with both `requiresConcentration` and an Item-target Pre-Effect can leave its Item buff in place after the caster loses concentration. If that Item effect is the cast's only remaining artifact, automatic interruption cannot even find the application ID. The two currently configured Item-target spells do not require concentration, so this is a supported authoring combination rather than a regression demonstrated by those two spell sources.

**Implementation direction.** Extend the existing concentration artifact traversal to collect and delete matching `item.effects`. Keep the exact caster UUID and application ID match; do not delete the Item or another cast's effects. Prefer one shared enumeration of artifact provenance for discovery and cleanup over a special-case path for one spell. Check permissions and GM authority using the existing lifecycle conventions.

**Acceptance evidence.** A test must create two Item effects from different applications on the same existing Item, interrupt one cast, and observe only its linked Item-owned effects removed. A second test must make the Item effect the sole artifact and trigger interruption through a normal caster event, not just by calling the low-level deletion function. Cover both `transfer: false` and the linked transferred effect. Run a change-specific Foundry E2E case because this combines Document ownership, effects, and a lifecycle Hook.

## Priority 2 — Exhaustion DOT configuration can apply wound damage

**Evidence.** `openspec/specs/active-effects/spec.md` (around lines 110–126 and 295) recognizes DOT changes keyed to either `system.gesundheit.wunden` or `system.gesundheit.erschoepfungen`. `IlarisActiveEffect.applyDotDamage` (`scripts/effects/active-effect.js`, lines 114–157) accepts any `system.gesundheit.*` key, but sends the rolled amount to `_applyDamageDirectly` using the stored damage type or `PROFAN`. The shared damage helper selects the actual health pool from `damageType.behavior.targetsErschoepfung`, not from the DOT key (`scripts/combat/dialogs/shared-dialog-helpers.js`, around lines 483–501). Consequently, an exhaustion-keyed DOT with the default damage type changes wounds while its extra chat message says “Erschöpfung”. The separate `getDotEffects` helper also identifies only wound keys (around line 99), although current combat hooks primarily use `dotChanges`.

**Scope.** The only configured compendium DOT found during this review is Pandämonium, which uses the wound key and `PROFAN`. This finding concerns the general effect authoring capability and the current spec; it does not claim that Pandämonium itself deals damage to the wrong pool.

**Implementation direction.** Decide and document whether the DOT key or damage type is authoritative. Validate or normalize the pair at authoring/materialization time so an exhaustion-keyed DOT cannot silently cause wounds. Keep the shared damage pipeline, including threshold and armor behavior. The chat message must describe the actual result, not present the rolled damage amount as the number of exhaustion points awarded.

**Acceptance evidence.** Exercise an exhaustion DOT at a known WS and verify the changed health field and the displayed result; exercise the wound case as a regression. Include a mismatched key/type case and prove it is rejected or normalized according to the revised specification. Test the real `applyDotDamage` outcome rather than only spying on whether the combat hook called it.

## Priority 2 — E2E tests can silently skip required fixtures

**Evidence.** The existing “AvoidTest talent dropdown persists a compatible profane talent” scenario in `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts` now calls `test.skip` when no profane skill or compatible talent is available (lines 355 and 380). The new tied casting scenario in `e2e/cases/e2e-026-pre-effect-resist-flow/e2e-026-pre-effect-resist-flow.spec.ts` skips if no pair of tied supernatural skills is found (line 427). The E2E README explicitly describes the latter skip. A missing required fixture or broken option population can therefore produce a green test run without exercising the named behavior.

**Implementation direction.** Make the required data deterministic: use an existing baseline fixture with an explicit assertion, or create the exact skill/talent combination during setup and restore it afterward. Keep the observable persistence and dialog assertions. Do not solve this by weakening expectations, broadening retries, or suppressing cleanup errors. If a scenario is truly optional, remove its claim from the required E2E coverage and document what validates the behavior instead.

**Acceptance evidence.** The scenarios must fail when their required options disappear and pass when those options exist. Check the tests in a clean E2E world, not only after another test has populated data.

## Test-change assessment

The changed tests do **not** support a general claim that expectations were rewritten merely to obtain green results:

- The resistance-flow E2E cases were changed from implicit success/failure behavior to explicit outcome payloads. That matches the new `resistanceOutcomes` model. Legacy fallback behavior still has unit cases in `scripts/effects/pre-effects/_spec/resist-handler.spec.js` (around lines 475–550). Consider an additional E2E legacy-source case only if the implementation review identifies an end-to-end compatibility risk; do not add a test that merely mirrors the implementation.
- The shared E2E fixture code now checks Actor state and embedded Item IDs more thoroughly and restores more mutable state. This is a meaningful isolation improvement.
- The `test.skip` changes above are the concrete loss of regression evidence. They should be fixed regardless of the intent behind them.
- E2E-005 and E2E-008 now read `renameTriumphWithCrit` to choose their expected label; the baseline no longer asserts that setting's default. That makes the tests robust to world configuration but no longer checks the documented default. Confirm that a separate setting test covers the `false` default or add a focused assertion. This is a verification task, not a release blocker by itself.
- `scripts/effects/pre-effects/_spec/item-target-effects.spec.js` constructs synthetic Items and Active Effects with a local `applyChange` implementation. This alone cannot verify Foundry's real effect schema. The actual Item path was separately exercised by the three E2E cases noted below, so do not report the numeric `mode` representation as a demonstrated runtime bug.

## Existing-code reuse and architecture assessment

The branch does extend important existing paths: Item changes are stored as embedded Active Effects; Actor preparation and owner-turn expiry were extended to visit them; ordinary damage is routed through the shared damage helper. These are sound reuse decisions and should be preserved while fixing the findings.

The older `flags.ilaris.weaponEnchantments` route and the newer Item Active Effect route coexist. The Item-target design explicitly keeps the former to read and release already saved enchantments while new Bannschwert casts use the latter (`openspec/changes/add-item-target-pre-effects/design.md`, “Weapon damage type and compatibility” and “Migration Plan”). Do not remove the older route solely because the code is duplicated. First establish whether saved legacy entries still need compatibility and test their expiry, release, and combat behavior alongside new effects.

The principal integration problem is that concentration artifact discovery was not extended when a new effect owner was introduced. Fixing that shared lifecycle is preferable to adding a spell-name branch or a second concentration mechanism.

## Corrected release-communication assessment — deferred by user

Direct native changes to a main-attribute path such as `system.attribute.GE.wert` are intentionally ignored by `IlarisActiveEffect` (`scripts/effects/active-effect.js`, lines 24–26 and 183–184). New additive changes are redirected to roll-only Ilaris modifiers by the effect editor or Pre-Effect processor. The current active-effects spec explicitly requires the legacy guard. The earlier review characterized the absence of an automatic world-data migration as a high-priority defect. That conclusion is **withdrawn** after project context clarified that reliable, established Active Effect data did not precede this feature. The current compendium source search found no direct main-attribute Active Effect change to migrate.

Before release, update the Breaking Changes message to tell users to reimport characters where needed and check custom house rules and self-authored Active Effects, especially direct main-attribute changes. The Changelog already mentions reimport but not the house-rule check. The dialog template is generated from `CHANGELOG.md` by `utils/generate-breaking-changes.js`; edit the source and regenerate when release text is actually being prepared. This task is **deferred** at the user's explicit request; do not implement it during the functional fixes.

The dialog stores `lastSeenBreakingChangesVersion` at major.minor granularity (`scripts/changelog/changelog-notification.js`, around lines 69–87). Updating the text of the existing `14.1` template would not show it again to a user who already acknowledged `14.1`. Plan the announcement for the appropriate next displayed version or an explicitly reviewed notification mechanism. Also reconcile the archived stacking design's statement that every existing native change retains its behavior with the current active-effects spec; avoid presenting that old migration statement as a current guarantee.

## Verification performed for this review

- `npm install --ignore-scripts --no-audit --no-fund`: succeeded.
- `npm test -- --runInBand`: 79 suites and 1,037 tests passed.
- `npx eslint .`: passed. The repository's `npm run lint` uses `--fix`, so the read-only lint command was used for this review.
- Foundry lifecycle `Status`: local world was ready.
- Targeted E2E: E2E-049 Bannschwert and E2E-053 Adamantium, three tests passed. This confirms the current Item-effect application/release path in a running Foundry client. It does not cover concentrated Item effects or exhaustion DOT.
- The full E2E suite was not run. The review did not alter production code or compendium data.

## Execution sequence for the implementing agent

1. Read `AGENTS.md` and `.agents/OPENSPEC_OPERATIONS.md`. Treat this document as review evidence, not as an OpenSpec proposal or permission to skip its self-review gate. For significant behavior changes, create or update the appropriate OpenSpec change before implementation and record its proposal self-review.
2. Reproduce the concentration and DOT scenarios against the current branch. Record the exact observed outcome, including whether the test is unit-only or from a running Foundry world.
3. Implement the shared lifecycle/validation fixes with minimal changes to existing paths. Preserve the supported legacy weapon-enchantment route.
4. Replace conditional E2E skips with deterministic setup or baseline assertions. Review changed test expectations against specs; preserve coverage for behavior that remains required.
5. Run `npm install` before build/test work. Run the relevant unit tests, `npm test`, read-only lint, and change-specific E2E using `node utils/foundry-lifecycle.mjs` as required. Use `PackAndRestart` after any `_source/` compendium edits and `Restart` after code/template changes that need a fresh client. Inspect the final diff for unrelated changes.
6. Request an independent risk-based review. Commit only task-related changes after required E2E passes, following the repository Git handoff rule. Leave the deferred Breaking Changes edit for the later release-text task.

## Completion criteria

- A concentrated Item-target application ends fully on every documented interruption path without removing an unrelated effect or the existing Item.
- An exhaustion DOT cannot silently damage wounds or misstate the actual health result in chat.
- The named E2E scenarios execute their assertions in a clean world and fail when the required fixture or UI behavior is absent.
- The required OpenSpec, unit, Foundry E2E, and diff-review evidence is recorded for the implementation; the release notice remains explicitly deferred.
