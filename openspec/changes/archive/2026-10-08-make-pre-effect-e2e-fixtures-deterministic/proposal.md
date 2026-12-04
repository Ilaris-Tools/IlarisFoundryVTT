## Why

Two Pre-Effect E2E scenarios call `test.skip` when the Foundry world lacks the skill/talent data their assertions require. A missing fixture or broken option population can therefore make the suite appear green without testing the named behavior.

## What Changes

- **Modified test behavior:** The AvoidTest talent-persistence and tied automatic casting scenarios must assert deterministic prerequisites or create and restore test-owned data; missing prerequisites fail the test instead of skipping it.
- Preserve the original user-visible assertions and equivalent coverage for existing resistance and casting behavior.
- Reuse the shared E2E baseline/snapshot utilities and document any required data in `e2e/README.md`.
- No runtime spell, Actor, or Item behavior changes. No compendium source migration or UI change is proposed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `e2e-testing`: Required scenarios with declared skill/talent fixtures fail on missing prerequisites and restore test-created data deterministically.

## Impact

- Tests: `e2e/cases/e2e-026-pre-effect-resist-flow/e2e-026-pre-effect-resist-flow.spec.ts`, `e2e/cases/e2e-027-pre-effect-sheet-config/e2e-027-pre-effect-sheet-config.spec.ts`, `e2e/README.md`, and shared E2E fixture helpers only if reusable setup is needed.
- Foundry v14 classes read or modified by E2E setup: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). Their ordinary Document update and embedded Item APIs are relevant.
- Hook events: none are introduced or changed; the tests exercise existing cast/resistance flows.
- Utilities: existing [`foundry.utils.deepClone`](https://foundryvtt.com/api/v14/functions/foundry.utils.deepClone.html) may be used to save test-owned source data; no new helper is required.
- This is a test-contract correction. It does not alter player-visible behavior.

## Testing Impact

- New unit tests: none unless a shared pure fixture-selection helper is extracted; if so, test its observable selection/failure contract without mocking system-internal modules.
- Existing unit tests: no production assertions need to change. Keep the existing tied-skill and resistance unit cases intact.
- Existing E2E: update E2E-026 and E2E-027 so each required option is constructed or asserted and the scenario fails if it disappears. Run each case alone, repeat it, and run them in reversed order to detect fixture leakage.
- New E2E files: none. The existing scenarios already specify the user-visible behavior; restoring their execution is the point of this change.
- Environment: a GM in `ilaris-e2e-world-v14363-r1`, the `HatAlles` caster, an imported spell Item for authoring, and the configured profane and supernatural skill packs. Use `e2e/shared/baseline.ts` and `e2e/shared/fixtures/foundry.ts` where possible. Restore any Actor/Item mutations, settings, chat, and application state in `finally` or the existing cleanup contract.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** E2E prerequisite setup and isolation for the named E2E-026/E2E-027 scenarios only; no production behavior or compendium source edit.
- **Affected requirements:** The `e2e-testing` delta adds deterministic execution and restoration. Existing Pre-Effect E2E assertions remain the behavioral source and are preserved.
- **API evidence:** The linked Foundry v14 Actor and Item document APIs support test-owned setup, with `foundry.utils.deepClone` available if the shared snapshot contract needs it. No new Hook is involved.
- **Testing impact:** Run each scenario alone, repeated, and in reverse order, then run the wider Pre-Effect slice. Missing data becomes a failure with a diagnostic; assertions are not weakened or skipped.
- **Migration and rollback:** No stored runtime-data migration. Restore test-owned state after each run; reverting test and README edits restores the old suite contract.
- **UI ordering:** The tests choose stable source-data options and verify the existing dropdown. No production UI ordering change.
- **Notes:** The exact fixture setup depends on the current dedicated world baseline and is an explicit apply task, not a reason to skip either scenario.
