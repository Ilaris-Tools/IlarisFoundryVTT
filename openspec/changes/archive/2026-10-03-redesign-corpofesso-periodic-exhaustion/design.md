## Context

Corpofesso's source Pre-Effect already creates an ActiveEffect with `system.ilarisPhysicalExertion.interval` snapshotted from the target's DH\* and effect-owned `progress`. `physical-exertion-effects.js` currently advances that progress on each qualifying skill or attack roll and updates `system.gesundheit.erschoepfung` directly. The spell lasts 16 owner initiative phases. `combat-turn-hooks.js` already settles finite effects at their owner's turn end through its `combatTurn`/`combatRound` and `updateCombat` coordination. Ordinary DOTs use that timing but have a separate typed-damage outcome.

## Goals / Non-Goals

**Goals:** Count one eligible Corpofesso phase when each affected Actor's Combatant begins its turn in a started Encounter, including turns with no roll or action; use each effect's existing DH\* interval; preserve direct Erschöpfung and independent effects; settle the final eligible phase before natural expiry; keep ordinary DOT behavior unchanged.

**Non-Goals:** Detect whether a combatant actually ran or attacked, inspect skill or attack rolls, infer exertion from Token movement, track phases outside an Encounter, add an exertion UI control, create a generic periodic-effect engine, or modify the spell's text, MR gate, and duration.

## Decisions

### A started Encounter supplies the phase clock

The `updateCombat` post-update hook supplies a beginning owner phase when the [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) has started and its current turn belongs to an affected [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html). The existing duration code also marks the _new_ combatant in `combatTurn`/`combatRound` and processes pending expiry after the update. Count Corpofesso for that same current combatant before deferred expiry, including the first turn on Encounter start. Compare `previous` and `current` round/turn to accept only forward transitions; the initial transition from round zero into round one is forward. Use the current Combatant's `actor` (including synthetic Token Actors). A combat/round/combatant phase identity can settle at most once, including repeated hook delivery and a rewind followed by replay. Merely adding an Actor to an unstarted Encounter, rolling during another combatant's turn, or rolling outside an Encounter does not count. An Encounter that has ended supplies no further phases. Rewinds do not award exhaustion or erase already awarded exhaustion.

This intentionally treats a participating combatant as fighting for every own phase, including waiting or not rolling. It removes the ambiguous idle-pause/reset rule from this automation: an eligible Encounter phase always advances progress; outside a started Encounter there is no automatic phase. To adjudicate Corpofesso outside normal combat, the table starts an Encounter and includes the target as a Combatant. Document this convention for players and GMs without changing the spell's rules text.

### Reuse Corpofesso state, not the DOT outcome engine

Keep `system.ilarisPhysicalExertion.interval/progress` and the existing target-DH* snapshot made by the Pre-Effect materializer. At phase settlement, each active matching [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) advances once. A finite positive interval matures at DH* phases, resets its own progress, and increases the owning [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)'s `system.gesundheit.erschoepfung` by exactly one through `Actor.update`. Two concurrent Corpofesso effects have separate counters and may each award an exhaustion point. Invalid or absent interval data must not silently tick.

Replace Corpofesso's `Ilaris.postSkillRoll`/`Ilaris.postAngriff`/`Ilaris.completedActivity` roll consumer with a phase-settlement entry point called by the existing GM-side `updateCombat` turn transition. Select the first active GM for owner-turn processing so two GM clients do not award the same phase twice. Do not add `system.ilarisPeriodic`, change `IlarisActiveEffect.applyDotDamage`, or alter ordinary DOT defaults. Register or order Corpofesso settlement before the existing deferred natural-expiry handler so the final active phase can count, while a previously disabled, suppressed, dispelled, or deleted effect cannot count. Verify that post-update `Combat.previous`/`current` capture the first turn and round wrap in the running world; if they do not, use the documented hook's `changed`/options to recover that identity before completing the change.

### Existing effects and rollout

The source Pre-Effect, materializer, and effect data shape stay unchanged, so no compendium repack or schema migration is needed. Existing applied effects may hold progress earned from rolls. The rollout policy is to expire and reapply those short-lived Corpofesso effects after updating the system; do not reinterpret saved roll progress as elapsed combat phases. Add this instruction to user-facing guidance. Rolling back restores the old counter, without automatically reversing Erschöpfung already applied.

## API Surface

- Classes used: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) (`started`, `turns`), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html) (`actor`), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) (`update`), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) (`update`), and [Hooks](https://foundryvtt.com/api/v14/classes/foundry.helpers.Hooks.html).
- Existing core hooks: [`combatTurn(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) are pre-update turn events; [`updateCombat(combat, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) follows the generic update-document signature. Recheck exact ordering and turn identity in Foundry v14 during implementation. Remove Corpofesso's subscription to the system-defined `Ilaris.postSkillRoll`, `Ilaris.postAngriff`, and `Ilaris.completedActivity` signals; other subscribers remain untouched.
- Utilities: no new `foundry.utils.*` helper is expected. Check the [v14 utility namespace](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [community wiki](https://foundryvtt.wiki/en/development/api) if implementation needs cloning, merging, or collection helpers.

## Testing Strategy

Update `physical-exertion-effects.spec.js` to test the phase transition against an Actor with independent effects, including no roll, multiple rolls, interval maturity, invalid interval, disabled/suppressed effects, and direct exhaustion. Update `combat-turn-hooks.spec.js` to test started versus unstarted Encounter, matching versus absent Combatant, the first turn, round wrap, rewind, final-turn expiry, and unchanged finite/infinite DOT outcomes. Preserve the materializer's existing target-DH\* snapshot test. Assert observable health and effect state, using the real modules with `jest.spyOn` or boundary mocks instead of mocking their implementation.

Rewrite E2E-047 to apply Corpofesso in a controlled Encounter and begin owner phases without rolling; include a phase with several rolls to prove it counts once, an unstarted Encounter, and exact DH\* maturity. Restore actor, effect, combat, and settings state through existing E2E helpers. Regression-run relevant ordinary DOT and passive-Zone cases. No manual-control UI case is needed.

## Risks / Trade-offs

- A combatant can wait, be inactive, or be unable to move yet still count. This is the explicitly chosen Encounter-as-combat convention; document it so the automatic result is predictable.
- An affected Actor omitted from the Encounter has no owner phase and therefore no automatic progress. Guidance must tell the table to include the target.
- The existing phase-1/phase-2 timing can double-process or miss the last combatant. Keep settlement in its GM-authoritative path and test the turn identity, round wrap, rewind, and final phase before expiry.
- Existing applied progress was measured in rolls. Require reapplication after rollout rather than silently converting its units.

## Migration Plan

No persisted field or compendium migration. On deployment, expire and reapply any currently active Corpofesso effects so their progress starts at zero under the Encounter clock. Keep all other ActiveEffects, DOTs, and health totals intact. If rollback is needed, restore the previous roll handler; Erschöpfung already awarded remains a table decision.
