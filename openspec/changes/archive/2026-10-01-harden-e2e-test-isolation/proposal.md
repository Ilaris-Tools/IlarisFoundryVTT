## Why

The E2E suite reuses a persistent Foundry world and, within multi-test files, one browser session. Presence checks do not prove that mutable fixtures are clean: a Skelettarius run displayed a `-36` Wunden/Furcht modifier on the shared caster, and that unexpectedly large negative modifier has occurred before. Its origin is not yet established; both leaked test state and a production calculation defect must be investigated rather than assumed away. A separate intermittent Pestgestank zone-target mismatch also needs evidence before its cause is assigned.

## What Changes

- **Modified test behavior:** define an explicit, test-owned clean-state contract before each E2E case and verified restoration afterward, without discarding the efficient per-file session reuse.
- Extend shared fixture support to capture/assert the mutable state a case actually depends on (including relevant Actor source/derived roll inputs, embedded documents, settings, scene documents, chat and transient browser overrides). Require actionable diagnostics when a precondition fails; do not silently normalize unknown state.
- Audit stateful E2E cases against the contract, starting with Skelettarius and Pestgestank. Determine where the `-36` modifier originates, restore the actual source of pollution or fix a proven production defect, and assert the intended cast result before expecting a summoned Token.
- Fix the independently reproduced physical-exertion defect exposed by the full-suite baseline assertion: ordinary Active Effects without a positive `ilarisPhysicalExertion.interval` currently award Erschöpfung on completed combat activity. Only explicitly configured effect-owned intervals may advance.
- Instrument the intermittent zone-target mismatch to distinguish stale canvas placeables, Region membership, wrong geometry, and leftover documents; replace the fixed delay with an observable readiness condition only after diagnosis.
- Document fixture ownership, setup/teardown expectations and an isolation/repeat/order validation recipe. No user-facing or compendium behavior is intentionally changed by the test-isolation work.

## Goals

- Every E2E case starts from declared, verified prerequisites independent of previous cases or aborted runs, and restores the state it changes even when an assertion fails.
- The recurring high negative caster modifier is explained and corrected at its source, with regression evidence; a test must not pass by merely forcing a favorable roll or ignoring a failed cast.
- Skelettarius and Pestgestank pass alone, repeated, and in the serial suite without fixed sleeps or order dependence.
- Shared helpers remain narrowly scoped to the dedicated E2E world and preserve baseline fixtures and per-file session reuse.

## Non-Goals

- Wiping or re-extracting the entire Foundry world before every test, deleting arbitrary user data, or increasing retries/timeouts to hide a failure.
- Changing spell, summoning or zone rules without evidence that production behavior is defective; a verified defect may require a separately scoped implementation decision.
- Redesigning the Playwright runner, replacing the dedicated baseline world, or removing session reuse.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `e2e-testing`: strengthen the existing state restoration and full-suite reproducibility requirements with pre-test verification, explicit ownership, failure diagnostics and repeat/order coverage.
- `physical-exertion-effects`: require an explicitly configured positive interval before an Active Effect reacts to completed physical/combat activity.

## Impact

- Expected files: `e2e/shared/baseline.ts`, `e2e/shared/fixtures/foundry.ts`, affected `e2e/cases/**/*.spec.ts` (at minimum E2E-035 and E2E-038), E2E documentation, and the proven `scripts/effects/physical-exertion-effects.js` defect with its unit test.
- Foundry v14 API classes anticipated: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) and [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html). `game.settings.get/set` and `CONFIG.Dice.randomUniform` are relevant runtime surfaces. The proven defect is reached through existing custom `Ilaris.completedActivity` dispatch using [Hooks](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html); no new Hook is introduced. Check whether [`foundry.utils.deepClone`](https://foundryvtt.com/api/v14/modules/foundry.utils.html) is appropriate before adding any clone helper.
- No new dependency, schema migration, UI ordering or compendium data change is planned. This modifies E2E setup/teardown behavior, not released game behavior.

## Testing Impact

- New unit scenarios: snapshot comparison and mismatch diagnostics, owned-resource restoration, and cleanup on thrown assertions where pure helpers are introduced. Existing unit tests: update only if a shared helper contract changes.
- Add a red/green unit regression proving ordinary, empty and zero-interval Active Effects cannot increase exhaustion during combat; retain the configured Corpofesso interval tests.
- Existing E2E cases affected: E2E-035 and E2E-038 first, then other stateful cases found by a suite-wide audit. New E2E case: a deliberately dirty test-owned fixture/abort recovery scenario if it can run safely in the dedicated world; otherwise cover this through focused repeats and precondition-failure tests.
- Environment: `ilaris-e2e-world-v14363-r1`, `e2e-gm`, `e2e-player` only where ownership is exercised, shared `HatAlles` and active scene. Promote reusable state tracking to `e2e/shared/`, while retaining case-specific ownership declarations in each case. Run isolated, repeated and order-varied focused tests, then the serial suite.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope is limited to dedicated-world E2E isolation and diagnosis; no blanket reset is allowed. The affected `e2e-testing` requirements and Foundry v14 document/API surfaces are identified; exact `game.settings` and cloning usage must be verified during apply against the [official API](https://foundryvtt.com/api/v14/) and [community wiki](https://foundryvtt.wiki/en/development/api). Testing impact includes unit, focused E2E and full-suite validation. Migration is unnecessary; rollback is reverting fixture/test changes, with any confirmed production defect separately reviewed. UI ordering is not applicable. **Note:** the source of `-36` and the Pestgestank mismatch remain unproven, so the design requires diagnostic evidence before choosing a code fix.

**Apply-phase scope review (2026-10-01): PASS_WITH_NOTES.** Full-suite E2E-031 reproducibly changed the canonical hero's exhaustion from 0 to 3. A `preUpdateActor` trace identifies `resolvePhysicalExertion` as the caller; its missing interval check treats every ordinary Active Effect as interval 1. The additional `physical-exertion-effects` requirement is confined to ignoring unconfigured/invalid intervals, with no data migration and rollback by reverting the guard. The existing [Hooks API](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html) and [Actor API](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) confirm the event/update surface; no UI ordering applies. The new unit test fails on the old implementation, and the E2E-031 then E2E-032 baseline sequence will exercise the fix. No other production behavior is in scope.
