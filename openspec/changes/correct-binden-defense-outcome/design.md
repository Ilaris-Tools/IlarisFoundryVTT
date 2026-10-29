## Context

The defender owns the live defense dialog. The successful-defense dispatch currently supplies `this.actor` as target and source; for Binden that is the defender. Binden's `_source/` data specifies immediate `VT -X` as the maneuver check and a continuing `VT -X` effect against the opponent until the attacker's next initiative phase. The direct processor E2E supplies the attacker manually and misses this dispatch error.

## Goals / Non-Goals

**Goals:** Correct attacker target, preserve defender's immediate cost, apply one continuing effect, and verify expiry.

**Non-Goals:** Change Binden's numeric value, other maneuvers, or the generic resistance handler.

## Decisions

1. In the successful-defense branch, pass `attackingActor` as the effect target and the defending dialog Actor as source. Keep the confirmed defense roll and input value. The shared dispatch function remains the only effect-creation path. Alternative: special-case Binden inside the processor; rejected because target selection belongs to outcome dispatch.
2. Keep the legacy `DEFENCE` modifier for the current `VT -X` Binden check; it is the cost named in `system.probe`. The persistent Pre-Effect is the separate penalty on the attacker. Inspect the screenshot's two “Ilaris: Binden” rows for pre-existing effects versus duplicate creation before changing data.

## API Surface

- Classes: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and its embedded-document APIs; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) initiative context.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: reuse current `foundry.utils.randomID`/`deepClone` where already used; check [community API guidance](https://foundryvtt.wiki/en/development/api) before new helpers.

## Risks / Trade-offs

- An attacker may have no owned Token but remains an Actor target; reuse the existing Actor resolution rather than token-only lookup.
- A repeat Binden use may legitimately create a second effect under current stacking policy; this change guarantees one creation per _one_ successful defense, not global deduplication.

## Migration Plan

No persisted schema change. Existing wrong-side effects already in a world are not automatically moved; release notes advise checking/removing them. Rollback restores previous dispatch behavior.

## Testing Strategy

Unit tests drive the full defender-wins path and verify immediate roll modifier separately from created effect. E2E stages a Binden defense and checks target identity, count, and owner-turn expiry. Use `Status`/`Restart` lifecycle steps before E2E; `PackAndRestart` only if source data changes.
