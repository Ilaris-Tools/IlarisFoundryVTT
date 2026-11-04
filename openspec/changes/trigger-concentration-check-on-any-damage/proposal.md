## Why

The current concentration disturbance path incorrectly treats newly inflicted wounds as the trigger for a Willenskraft check. Ilaris calls for a check after any positive damage suffered while concentrating; wound count sets the difficulty modifier, but zero wounds do not cancel the check.

## What Changes

- Trigger one Willenskraft check at difficulty 16 after every positive damage event suffered by a concentrating Actor, including damage that causes no wound or health-pool change.
- Add +4 difficulty for each wound calculated from the event before LEP conversion; retain the applicable WS/WS\* and armor-bypass rules for that calculation.
- Define qualifying positive damage as a positive amount entering the system's damage application after attack armor mitigation. Wound thresholds and LEP bookkeeping do not determine whether the event qualifies. Zero damage, healing, and damage fully absorbed before system damage application do not trigger a check.
- Apply this to damage routed through the system damage application regardless of whether its authored damage behavior targets Wunden or Erschöpfung.
- Preserve one prompt per damage event, independent prompts for distinct hits, owner-event deduplication, and existing failure detonation and concentration cleanup.
- Explicitly replace the prior `fix-concentration-disturbance-wound-threshold` requirement and its no-prompt expectations, which incorrectly gated checks on wounds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `concentration-lifecycle`: Define the positive-damage trigger, wound-derived difficulty, and preserved failure behavior for concentration checks.

## Impact

- `scripts/combat/dialogs/shared-dialog-helpers.js`: damage-event eligibility and wound-derived modifier passed to concentration handling.
- `scripts/effects/concentration-lifecycle.js`: accept a positive damage event even when the derived wound count is zero, while retaining check difficulty and resolution semantics.
- `scripts/combat/_spec/shared_dialog_helpers.test.js` and `scripts/effects/_spec/concentration-lifecycle.spec.js`: replace incorrect no-prompt expectations and preserve event deduplication and failure cleanup coverage.
- E2E-051 Ignisphaero concentration scenario.
- Foundry API surface: existing [`Actor#update`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#update) calls persist damage and concentration request state. No new Foundry classes, Hook events, or `foundry.utils.*` helpers are proposed. This modifies existing behavior.

## Testing Impact

- Unit tests: replace the `shared_dialog_helpers.test.js` cases expecting no disturbance for subthreshold damage in standard and LEP modes with assertions for one check at difficulty 16; add or update zero-damage, healing, fully armor-absorbed, and positive exhaustion-targeting damage cases. Retain and verify +4 per threshold-derived wound, including LEP mode; distinct applications remain separate prompts.
- Unit tests: update `concentration-lifecycle.spec.js` so a zero-wound positive-damage event opens the check, and verify difficulty 16 at zero wounds, 20 at one wound, and 24 at two wounds. Preserve owner-event deduplication, successful check continuity, and failure detonation/cleanup assertions.
- Existing expectations in `fix-concentration-disturbance-wound-threshold` that assert no prompt for subthreshold positive damage are incorrect and SHALL be superseded, not retained as desired behavior.
- E2E: update E2E-051 at `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` to prove a positive subthreshold hit prompts once and a failed check detonates/cleans the associated sphere once; keep a zero-damage/no-prompt control and verify separate hits remain independent.
- Environment: existing isolated `ilaris-e2e-world-v14363-r1`, GM browser, and existing fixture actors/tokens; no additional player or shared fixture is expected. Runtime execution remains part of apply-phase verification.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- Scope: changes only damage-triggered concentration disturbance eligibility and corrects the prior wound-gated proposal; damage and cleanup behavior outside the concentration consequence remain in place.
- Affected requirements: `concentration-lifecycle`, specifically the requirement for interruption after a failed damage disturbance check.
- API evidence: existing Actor updates use the linked Foundry v14 `Actor#update` API; the design will document whether current update and Hook pathways remain unchanged. No new Foundry APIs are proposed.
- Testing impact: focused unit cases and E2E-051 are named above; incorrect no-prompt expectations are explicitly slated for replacement while independent-hit and failure cleanup coverage is retained.
- Migration/rollback: no persisted data migration. Rollback consists of reverting the helper/lifecycle behavior and corresponding tests/spec delta together; the superseded wound-threshold change must not be archived as the governing requirement.
- UI ordering: not applicable; the existing Willenskraft dialog and its ordering are unchanged.
- Note: the apply phase must confirm at the actual damage call boundary that the supplied amount is after armor mitigation; if an upstream caller has not yet applied mitigation, it must pass an explicit post-mitigation amount or establish the boundary before triggering.
