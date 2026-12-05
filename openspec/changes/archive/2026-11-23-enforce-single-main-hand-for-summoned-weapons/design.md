## Context

The `summonItem` path sets the created weapon as the main weapon and clears only existing weapons with the same Item type. Manual Actor sheet selection and the FAQ treat both weapon types as sharing one main and one off-hand slot. The existing main spec encodes the conflicting same-type behavior.

## Goals / Non-Goals

**Goals:** One shared main slot after a successful summon, use existing equipment semantics, preserve summon and marker lifecycles, and handle creation failure without silent slot loss.

**Non-Goals:** Delete earlier summons, restore a previously selected weapon at expiry, redefine ordinary hand rules, or migrate every existing Actor automatically.

## Decisions

1. Review and reuse or extract the existing sheet/Actor hand-selection logic where practicable. Clear `hauptwaffe` across both `nahkampfwaffe` and `fernkampfwaffe`, not just the clone's type. Preserve legitimate off-hand state and the existing two-handed behavior; do not infer new slot transitions from the number of hands alone.
2. Apply selection only for an actually created weapon; an ordinary summoned non-weapon must not change hands. Ensure failed creation, effect-marker creation failure and cleanup do not leave unintended selection changes. Consider overlapping requests to the same Actor so two successful summons cannot leave two selected main weapons. Do not remove unrelated Items or markers.
3. Recasting still creates separate Item and marker applications. Expiry or charge exhaustion removes only its own summoned Item and does not reactivate old weapon selections.

## API Surface

Check v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) embedded Item creation/update/deletion, [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and community helpers. Prefer existing Actor helpers and documented document APIs, including `foundry.utils.*` as appropriate; no new Hook is planned.

## Testing Strategy

Use behavior-derived unit tests for both weapon-type orders, hand-state compatibility, unrelated Items, multiple tracked summons, failure cleanup and concurrent execution. Exercise both summon orders and the visible main-hand icons in E2E-034 in an isolated world; snapshot and restore previous hand flags and assert no pre-existing test coverage is weakened.

## Risks / Trade-offs

Two-handed preparation depends on owned-Item derived data; avoid reading unprepared compendium `computed` fields. Existing duplicate selections are not silently rewritten across a world, but are normalized when a new weapon is selected. Failure must not restore stale flags over a newer legitimate user selection.
