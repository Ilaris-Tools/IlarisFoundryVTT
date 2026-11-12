## Why

Damage can open a Willenskraft concentration check even when it inflicts no wound, especially in LEP mode where the wound count is replaced by residual LEP damage. That makes concentration checks depend on health-pool bookkeeping instead of the wound threshold that triggers them.

## What Changes

- Pass the wound count calculated before LEP health-point application to concentration disturbance handling.
- Ensure one damage event produces at most one disturbance prompt while separate damage events remain independently eligible.
- Extend unit and E2E regression coverage for subthreshold damage, one-wound damage, and repeated event delivery.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `combat`: Concentration disturbance checks are triggered by newly inflicted wounds, regardless of health application mode.

## Impact

- `scripts/combat/dialogs/shared-dialog-helpers.js` and its unit tests.
- E2E-051 Ignisphaero concentration coverage.
- Foundry APIs touched: `Actor#update` (https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#update), used by the existing damage path; no Hooks, Foundry utility helpers, or new API surface are introduced. This modifies existing behavior.

## Testing Impact

- Unit tests: verify no prompt for subthreshold damage in threshold and LEP modes, one prompt for a one-wound hit in both modes, and that separate damage applications remain separate prompts.
- E2E: extend E2E-051 to verify a subthreshold hit creates no Willenskraft dialog and a one-wound hit creates one prompt and detonates only once on failure.
- Existing unit test file: `scripts/combat/_spec/shared_dialog_helpers.test.js`.
- Existing E2E case: `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts`.
- Environment: existing isolated `ilaris-e2e-world-v14363-r1`, GM browser and current fixture actors/tokens; no additional player or shared fixture is required. Runtime execution is coordinated separately.

## Proposal Self-Review

**Decision: PASS**

- Scope: fixes damage-triggered concentration checks at the wound threshold; preserves distinct-hit behavior.
- Affected requirements: combat damage and concentration disturbance, covered by the `combat` delta spec.
- API evidence: existing `Actor#update` usage is documented at the linked Foundry v14 API page; no new Hooks or utilities are added.
- Testing impact: focused unit regression and E2E-051 extension are listed above.
- Migration/rollback: no data migration; revert the helper change and its tests to roll back.
- UI ordering: not applicable; the existing Willenskraft dialog presentation is unchanged.
