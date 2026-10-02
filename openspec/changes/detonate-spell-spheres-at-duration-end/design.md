## Context

`createSpellSphereFromPreEffect` creates a caster-owned [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and two-owner-turn [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) marker. Commit `55f202c3` made the owner-turn `updateCombat` expiry call the same GM-authoritative detonation service as deliberate `Detonieren`. That service uses a temporary [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), radial damage, and cleanup. `interruptConcentration` still deletes provenance-matched effects before Tokens, causing an undetonated sphere to disappear silently. The six Sphaero source records require explosion when concentration is lost.

## Goals / Non-Goals

**Goals:** Natural timer expiry and existing concentration interruption each detonate an undetonated sphere at its current Token location once, using authored dice, distance falloff, damage type, and elemental side effect. Deliberate detonation remains available. The sphere Actor, Token, and marker are removed, as are the interrupted cast's other concentration artifacts. Ordinary timed summons retain their expiry behavior.

**Non-Goals:** Automatic movement, Blickkontakt checks, _Vorgegebene Bewegung_, adding an explicit manual concentration-release control, or changing the full _Konzentration_ action economy.

## Decisions

1. **Use explicit trigger intent.** Normal duration-end expiry remains identified by `sourceType: spellSphereMarker` and the owner-turn timing path. Concentration interruption becomes a second explicit trigger in `interruptConcentration({casterUuid, applicationId})`; deletion of an arbitrary marker or Token does not by itself cause a blast. Resolve only spheres whose `flags.ilaris.concentration` match that exact provenance. The sphere's own `spellSphere.applicationId` can differ and is not a substitute for concentration provenance.
2. **Detonate before deleting the cast.** Before `interruptConcentration` removes provenance-matched ActiveEffects, Tokens, or other artifacts, identify linked, unspent spheres with a live Token and ask the existing detonation service to resolve them. That service removes each sphere Actor, Token, and marker. Then run the existing generic cleanup for all remaining effects, items, Tokens, and Regions using their exact IDs. Missing or spent spheres fall through to idempotent cleanup without another blast. Preserve error visibility if damage application fails; its `finally` cleanup still runs.
3. **Keep GM authority and authenticated provenance.** The active GM remains the only client that applies the blast. A GM-originated interruption can call `detonateSpellSphere` directly. For a player-originated interruption, use the existing sphere `updateActor` request path with Foundry-supplied `userId` or an equivalently authenticated document workflow; do not trust a caller-supplied socket `userId`. Ensure the player-side cleanup waits for GM completion or is delegated to the GM, so it cannot delete the Token before the blast. Verify the owner/GM permission and caster, Token, Scene, and concentration links before detonation.
4. **Share one blast across competing triggers.** Deliberate, duration-end, and concentration-loss requests use `detonateSpellSphere` and its spent/in-flight protection. A rejected request cannot suppress a later authorized one. Stale marker snapshots and repeated concentration interruption cannot apply damage twice. If a natural expiry and interruption race, the winner removes the sphere and the loser performs only residual cleanup.
5. **Keep normal combat timing.** The sphere's `expiresOn: turnEnd` marker remains governed by the existing two-phase owner-turn semantics. No new tick loop or world-time approximation is introduced.

## API Surface

- Existing classes: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), and [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html); none are extended.
- Existing Hooks: [`combatTurn(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) prepare the timer on the initiating client; [`updateCombat(combat, changed, options, userId)` and `updateActor(actor, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) are typed document update Hooks that run on connected clients with a Foundry-supplied updater ID. `updateActor` is already used for deliberate detonation and is the preferred authenticated player request surface. `Ilaris.postSkillRoll` is a system Hook that can trigger concentration interruption; new spell casts also call `interruptCasterConcentration`. Verify signatures and async ordering during application.
- Existing globals/utilities: `fromUuid`, `foundry.utils.getProperty`, `foundry.utils.deepClone`, `foundry.utils.randomID`. Check the [v14 utility namespace](https://foundryvtt.com/api/modules/foundry.utils.html) and [community API guidance](https://foundryvtt.wiki/en/development/api); no new helper should be needed.

## Testing Strategy

- Preserve the completed timer and radial service tests. Add `concentration-lifecycle.spec.js` tests derived from the new concentration-loss scenario: blast before matched marker/Token deletion, one radial application, deletion of unrelated artifacts from the same cast, preservation of artifacts from a different application, and no blast for missing/spent spheres. Use `jest.spyOn` on the real sphere module or boundary document mocks; do not mock system-internal modules wholesale.
- Add player-originated authenticated request completion and competing manual/concentration requests to `concentration-lifecycle.spec.js`; rerun the existing `spell-spheres.spec.js` and combat timing tests for deliberate and duration-end races, rejected-first and authorized-second requests, and exact once-only Roll/damage/cleanup behavior.
- Revise `e2e-051-ignisphaero-sphere.spec.ts`: a visible ordinary-skill roll now causes a blast from the sphere's current location, with exactly one new target damage message, increased wounds, and no surviving Actor/Token/marker. Exercise a failed Willenskraft disturbance with a deterministic fixture; preserve the deliberate and duration-end paths. Run with GM and caster owner after `Restart` and `Status`. No clone-specific E2E is needed because all spheres share the service.

## Risks / Trade-offs

- [Player-originated interruption deletes Token before GM blast] → Require authenticated request completion or GM-owned cleanup before generic deletion; assert in player E2E.
- [Race between manual request, timer, and concentration interruption] → Reuse spent/in-flight protection; assert exactly one roll/application across trigger pairs and request orderings.
- [Marker deletion re-enters cleanup] → Make missing-document cleanup idempotent and test the normal expiration sequence.
- [Current UI error text names Ignisphaero] → Use a generic sphere error label if this path exposes it for elemental siblings; no new UI component.

## Migration / Rollback

No persisted-schema migration. Already-active sphere Actors, markers, and Tokens carry the required concentration provenance. Rollback of this revision restores the committed concentration cleanup path without reverting duration-end detonation; deliberate detonation still works.

## Open Questions

None for this scope. Automatic Blickkontakt loss remains deferred.
