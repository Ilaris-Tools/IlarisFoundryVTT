## Context

The generic attack roll has no fixed success target and records false. The later defense comparison confirms the hit, but the Pre-Effect processor rejects the original false result.

## Decisions

1. Compute one authoritative outcome after defense comparison and pass confirmed-hit truth to on-hit Pre-Effects while retaining the original attack total for resistance difficulty.
2. Keep generic dice success semantics unchanged. Preserve critical/fumble and successful-defense routing.
3. Prevent double dispatch and do not trigger on-hit effects after a successful defense.

## API Surface

Use Foundry v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html). No Hook changes or new `foundry.utils.*` helper; check [community guidance](https://foundryvtt.wiki/en/development/api) before adding one.

## Risks and Rollback

Original roll totals and unrelated roll types remain unchanged. Revert dispatch adaptation to roll back; no migration.

## Testing Strategy

Unit truth table for ordinary failed defense, successful defense, crit and fumble. Extend E2E-035 with full attack → failed defense → resistance → Liegend and a successful-defense negative case. Restore combat fixtures.
