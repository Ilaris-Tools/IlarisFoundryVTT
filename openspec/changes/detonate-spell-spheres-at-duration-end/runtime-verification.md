# Runtime Verification: detonate-spell-spheres-at-duration-end

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** worktree state

## Applicability

This changes the observable combat duration and radial damage of a spell sphere.

## API and call-path audit

- [Foundry v14 `combatTurn`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) receive `(combat, updateData, updateOptions)` before the database update on the initiating client. The [typed document update hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) receives `(document, changed, options, userId)` after update on all connected clients; this covers `updateCombat` and `updateActor`.
- The [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) v14 APIs expose the existing `update`, `delete`, and embedded-document methods used here. The [utility namespace](https://foundryvtt.com/api/modules/foundry.utils.html) and [community API guide](https://foundryvtt.wiki/en/development/api) were checked; the existing `getProperty`, `deepClone`, and `randomID` use suffices.
- Natural owner-turn expiry: `combatTurn`/`combatRound` calls `reduceEffectDurationForCombatant`, which sets `_pendingExpiry` for `turnEnd` effects. The GM-only `updateCombat` hook later sees the flag and calls `expireEffect`. Only this owner-turn path will pass explicit natural-expiry intent.
- Concentration interruption: `interruptConcentration` deletes matching ActiveEffects and Tokens directly. Token deletion calls `cleanupSpellSphereActor`, which removes the sphere Actor and any surviving timer. It never goes through the owner-turn expiry callback.

## Traceability

| Case  | Requirement scenario / task      | Player-visible behavior                                                               |
| ----- | -------------------------------- | ------------------------------------------------------------------------------------- |
| RV-01 | Normal duration end; 4.1         | Sphere explodes after its caster's second owner turn; damage and cleanup are visible. |
| RV-02 | Prior deliberate detonation; 4.2 | Detonieren produces one explosion and no later duplicate.                             |
| RV-03 | Concentration interruption; 4.2  | A failed/interrupting concentration action removes a sphere without a blast.          |

## Preconditions and baseline

- **World / user / scene:** dedicated world, GM and `e2e-player`, active grid Scene.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, Ignisphaero from `Ilaris.zauberspruche-und-rituale`.
- **Baseline IDs/state to restore:** captured per-test by E2E-051; exact created Actor, Token, ActiveEffect, Item, Combat, and ChatMessage IDs; caster ownership, pause state, active combats, and dice random source.
- **Restart action:** `Restart` after code change, then `Status` reported ready before test.
- **Foundry v14 API / wiki references consulted:** links in audit above.

## UI acceptance contract

Not applicable; this change adds no rendered UI surface or control.

## Cases

### RV-01 — Natural expiry explodes once

- **Trace:** normal duration end; task 4.1.
- **Status:** pass.
- **Fixture/setup:** E2E-051's caster, sphere, combat, and target Tokens.
- **Visible player path:** cast/create the sphere through the existing case path; advance combat through two caster turns with the combat tracker.
- **Expected visible result:** one radial explosion, distance-reduced damage, no sphere Token or Actor.
- **Visual assertion:** not applicable; existing rendered surface is unchanged.
- **State corroboration:** exact explosion chat delta, target wounds, no marker or orphan documents.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only.
- **Console/page errors:** no unexpected diagnostics in the passing run.
- **Evidence:** `e2e-051-ignisphaero-sphere.spec.ts`, final run passing in 44.8 s. One center and one edge damage message, zero outside messages; an earlier diagnostic run observed center damage 24/4 wounds, edge damage 6/1 wound, outside 0. Actor, Token, and marker all absent after expiry; zero explosion Regions.
- **Cleanup:** exact test-owned IDs in `finally`.
- **Result / unverified boundary:** Passed for Ignisphaero in the dedicated world. Elemental siblings share the detonation service and are covered by unit behavior rather than separate live casts.

### RV-02 — Deliberate detonation

- **Trace:** prior detonation; task 4.2.
- **Status:** pass.
- **Fixture/setup:** E2E-051 owner sphere.
- **Visible player path:** open sphere sheet and click Detonieren.
- **Expected visible result:** one explosion and no later blast.
- **Visual assertion:** existing action remains visible in the existing sheet; screenshot `test-results/e2e-051-ignisphaero-action.png`.
- **State corroboration:** damage and cleanup, no later marker.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only.
- **Console/page errors:** no unexpected diagnostics in the passing run.
- **Evidence:** E2E-051's existing visible Detonieren button path passed in the same run; owner and player socket requests removed their spheres with one blast.
- **Cleanup:** exact test-owned IDs in `finally`.
- **Result / unverified boundary:** Passed; no duplicate blast after the deliberate action.

### RV-03 — Concentration cleanup

- **Trace:** concentration interruption; task 4.2.
- **Status:** pass.
- **Fixture/setup:** E2E-051 second sphere.
- **Visible player path:** submit ordinary skill roll on caster sheet.
- **Expected visible result:** sphere disappears without explosion.
- **Visual assertion:** existing skill dialog remains visible and usable.
- **State corroboration:** no linked sphere Actor, Token, marker, or new blast chat; sentinel target wounds unchanged.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only.
- **Console/page errors:** no unexpected diagnostics in the passing run.
- **Evidence:** E2E-051's visible skill-roll path removed the second sphere before detonation. The final run asserted exact linked Actor, Token, and marker absence, zero new blast chat messages, and unchanged sentinel target wounds.
- **Cleanup:** exact test-owned IDs in `finally`.
- **Result / unverified boundary:** Passed for ordinary skill-roll interruption with explicit live no-blast assertions.

## Teardown record

- **Created IDs removed:** E2E-051 records each created Actor, Token, ActiveEffect, Item, and Combat ID in `__ignisphaeroBaseline.created`; the passing teardown asserted all recorded IDs absent.
- **Settings, targets, documents, chat, map objects, and effects restored:** caster Actor snapshot and ownership, active combats, pause state, dice random source, and test-created ChatMessages restored or removed in `finally`; canonical baseline assertion passed.
- **Termination/failure cleanup verified:** `finally` uses exact recorded IDs and checks for survivors; recovery after a killed process was not exercised.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics and disposition:** none in the passing E2E run.
- **Runtime validation conclusion:** `Restart` and `Status` ready; E2E-051 passed (1 test, final run 44.8 s). Unit validation passed (78 suites, 980 tests) and lint exited 0. An earlier diagnostic E2E exposed a provenance comparison bug: sphere creation has a separate application ID from concentration provenance. The fix compares marker and sphere concentration flags; the final E2E and distinct-ID unit regression passed.
