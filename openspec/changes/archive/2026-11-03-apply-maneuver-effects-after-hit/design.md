## Context

The generic attack roll has no fixed success target and records false. The later defense comparison confirms the hit, but the Pre-Effect processor rejects the original false result.

## Decisions

1. Compute one authoritative outcome after defense comparison and pass confirmed-hit truth to on-hit Pre-Effects while retaining the original attack total for resistance difficulty.
2. Keep generic dice success semantics unchanged. Preserve critical/fumble and successful-defense routing.
3. Prevent double dispatch and do not trigger on-hit effects after a successful defense.

## API Surface

Use Foundry v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html). No Hook changes or new `foundry.utils.*` helper; check [community guidance](https://foundryvtt.wiki/en/development/api) before adding one.

## UI Acceptance Contract

No new layout is introduced. After a defender loses the attack comparison, the existing chat resistance prompt appears once and the ordinary resistance flow can apply Liegend. A successful defense leaves the on-hit prompt absent. Verify the visible chat and actor effect status in the existing dark-theme world.

## Risks and Rollback

Original roll totals and unrelated roll types remain unchanged. Revert dispatch adaptation to roll back; no migration.

## Testing Strategy

Unit truth table for ordinary failed defense, successful defense, crit and fumble. Extend E2E-035 with full attack → failed defense → resistance → Liegend and a successful-defense negative case. Restore combat fixtures.
