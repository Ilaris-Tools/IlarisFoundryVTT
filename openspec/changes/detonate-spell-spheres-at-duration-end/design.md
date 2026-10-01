## Context

`createSpellSphereFromPreEffect` creates a caster-owned [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and two-owner-turn [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) marker. The generic owner-turn `updateCombat` path calls `expireEffect`, which currently deletes the linked Token without exploding. Deliberate `Detonieren` already runs a GM-authoritative, permission-checked, once-only explosion with a temporary [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), radial damage, and cleanup. Concentration interruption separately removes artifacts and must stay distinct.

## Goals / Non-Goals

**Goals:** A natural sphere timer expiry detonates at the Token's current location once, using the authored dice, distance falloff, damage type, and elemental side effect; all linked artifacts are then removed. Ordinary timed summons retain their current expiry behavior.

**Non-Goals:** Automatic movement, Blickkontakt checks, _Vorgegebene Bewegung_, auto-detonation on concentration failure, or changing the full _Konzentration_ action economy.

## Decisions

1. **Distinguish expiry reason.** Only `sourceType: spellSphereMarker` reaching zero through the owner-turn timer requests the explosion. Generic `expireEffect` calls for cleanup and concentration deletion must not imply detonation. Passing an explicit natural-expiry intent through the timing path is safer than treating every marker deletion as expiry.
2. **Reuse the existing detonation service.** Have the GM authority invoke `detonateSpellSphere` with the active GM's user ID; do not copy radial math into `combat-turn-hooks.js`. Its `spent` flag and `inFlight` guard prevent two concurrent calls from dealing damage twice. Resolve the sphere from its recorded application/token identity and verify the caster link before invoking; a missing/stale sphere cleans up quietly.
3. **Preserve cleanup ownership.** The detonation service removes Token, sphere Actor, and marker. The timer path must not call the generic token deletion first and must tolerate the marker already being deleted after successful detonation. If detonation cannot run because the sphere is missing, fall back to normal marker cleanup; if damage application throws, existing `finally` cleanup still runs, and the error is surfaced for diagnosis.
4. **Keep normal combat timing.** The sphere's `expiresOn: turnEnd` marker remains governed by the existing two-phase owner-turn semantics. No new tick loop or world-time approximation is introduced.

## API Surface

- Existing classes: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), and [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html); none are extended.
- Existing Hooks: [`combatTurn(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) prepare the timer on the initiating client; [`updateCombat(combat, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) is the typed document update Hook that finishes expiry on connected clients, with the existing GM guard. `updateActor(actor, changed, options, userId)` remains the deliberate-detonation request path. Verify these v14 signatures during application.
- Existing globals/utilities: `fromUuid`, `foundry.utils.getProperty`, `foundry.utils.deepClone`, `foundry.utils.randomID`. Check the [v14 utility namespace](https://foundryvtt.com/api/modules/foundry.utils.html) and [community API guidance](https://foundryvtt.wiki/en/development/api); no new helper should be needed.

## Testing Strategy

- Use `combat-turn-hooks.spec.js` for a timer zero transition, with a real `expireEffect` where feasible and boundary mocks for Foundry collections/documents. Use `spell-spheres.spec.js` for the observable one-damage-event/cleanup result through the real detonation module; do not `jest.mock` system-internal modules.
- Cover deliberate detonation just before expiry, missing Token/Actor, concentration cleanup, multiple active clients or repeated expiry callback, and ordinary summon timer unchanged.
- Extend `e2e-051-ignisphaero-sphere.spec.ts`: create one caster-owned sphere and target, advance combat through two owner turns, assert one explosion and no linked world Actor/Token/marker. Run with GM and caster owner in the baseline world after `Restart`. No clone-specific E2E is needed because all spheres share this runtime.

## Risks / Trade-offs

- [Race between manual request and timer] → Reuse `spent`/`inFlight`; assert exactly one roll/application.
- [Marker deletion re-enters cleanup] → Make missing-document cleanup idempotent and test the normal expiration sequence.
- [Current UI error text names Ignisphaero] → Use a generic sphere error label if this path exposes it for elemental siblings; no new UI component.

## Migration / Rollback

No persisted-schema migration. Already-active sphere markers use the same `sourceType` and linked Token flags. Rollback restores the prior natural-expiry cleanup path; manually placed sphere Actors can still be detonated by their owners.

## Open Questions

None for this scope. Whether concentration loss should detonate is intentionally deferred for beta.
