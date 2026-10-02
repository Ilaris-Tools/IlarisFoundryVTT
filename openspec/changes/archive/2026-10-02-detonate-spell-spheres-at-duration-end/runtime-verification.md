# Runtime Verification: detonate-spell-spheres-at-duration-end

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** worktree state

## Applicability

This changes the observable combat duration and concentration-loss behavior of a spell sphere. Duration-end and deliberate detonation passed in the first phase; the corrected concentration-loss paths now have live evidence.

## API and call-path audit

- [Foundry v14 `combatTurn`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html) receive `(combat, updateData, updateOptions)` before the database update on the initiating client. The [typed document update hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) receives `(document, changed, options, userId)` after update on all connected clients; this covers `updateCombat` and `updateActor`.
- The [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) v14 APIs expose the existing `update`, `delete`, and embedded-document methods used here. The [utility namespace](https://foundryvtt.com/api/modules/foundry.utils.html) and [community API guide](https://foundryvtt.wiki/en/development/api) were checked; the existing `getProperty`, `deepClone`, and `randomID` use suffices.
- Natural owner-turn expiry: `combatTurn`/`combatRound` calls `reduceEffectDurationForCombatant`, which sets `_pendingExpiry` for `turnEnd` effects. The GM-only `updateCombat` hook later sees the flag and calls `expireEffect`. Only this owner-turn path will pass explicit natural-expiry intent.
- [Foundry v14 typed document update Hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html): `updateActor(actor, changed, options, userId)` fires on connected clients after an Actor update; `userId` is supplied by Foundry for the user who triggered that update. The documented [Actor methods](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) include `update`, `deleteEmbeddedDocuments`, and `testUserPermission`. The [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) document APIs cover the existing cleanup operations. The [v14 utility namespace](https://foundryvtt.com/api/modules/foundry.utils.html) and [community API guide](https://foundryvtt.wiki/en/development/api) were rechecked; the existing `getProperty`, `deepClone`, and `randomID` helpers suffice.
- Concentration entry points: `Ilaris.postSkillRoll` invokes `interruptCasterConcentration` after an ordinary skill roll; a failed Willenskraft disturbance invokes `interruptConcentration` for its captured application IDs. New spell casts also call `interruptCasterConcentration`. The concentration identity is the exact `flags.ilaris.concentration.{casterUuid,applicationId}` on sphere Actor, marker, and Token, which can differ from `spellSphere.applicationId`.
- Implemented interruption: on a player client, the caster Actor receives a unique interruption nonce; the active GM receives the authenticated `updateActor` Hook and owns the interruption. The GM resolves each matching live sphere through `detonateSpellSphere` before deleting remaining provenance-matched effects, items, Tokens, or Regions. The existing spent/in-flight guard preserves one-blast behavior. Ordinary-skill, new-cast, and failed-disturbance paths share this implementation.

## Traceability

| Case  | Requirement scenario / task      | Player-visible behavior                                                               |
| ----- | -------------------------------- | ------------------------------------------------------------------------------------- |
| RV-01 | Normal duration end; 4.1         | Sphere explodes after its caster's second owner turn; damage and cleanup are visible. |
| RV-02 | Prior deliberate detonation; 4.2 | Detonieren produces one explosion and no later duplicate.                             |
| RV-03 | Concentration loss; 9.1          | A visible ordinary skill roll detonates the sphere once before cleanup.               |
| RV-04 | Player-owned caster; 9.1         | A player-originated interruption reaches the GM and causes one blast.                 |
| RV-05 | Failed Willenskraft; 9.2         | A failed disturbance check detonates the matching sphere once.                        |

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

### RV-03 — Concentration loss detonates once

- **Trace:** concentration-loss scenario; task 9.1.
- **Status:** pass.
- **Fixture/setup:** E2E-051 caster-owned second sphere, exact linked marker/Token IDs, center/edge/outside target Tokens, and pre-roll chat/health baseline.
- **Visible player path:** submit an ordinary skill roll on the caster sheet.
- **Expected visible result:** one radial blast at the sphere Token's current location, center damage greater than edge damage, no damage outside the radius, then sphere disappearance.
- **Visual assertion:** existing skill dialog remains visible and usable.
- **State corroboration:** exact new damage chat and wound deltas; no linked sphere Actor, Token, or marker; no duplicate blast after a later timer callback.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only.
- **Console/page errors:** none in the passing run.
- **Evidence:** E2E-051 passed on 2026-10-02 in 1.2 minutes. The visible GM skill dialog submitted the roll after the sphere Token moved. The fixture asserted the Token reached its requested position and the damage sentinel was at its new center. Exactly one new sentinel damage message appeared, parsed damage was positive, and wounds increased. Sphere Actor, Token, and marker were absent; zero explosion Regions remained.
- **Cleanup:** exact test-owned IDs in `finally`.
- **Result / unverified boundary:** Passed for Ignisphaero. The unit suite covers exact application cleanup and one-blast race behavior.

### RV-04 — Player-originated concentration loss

- **Trace:** concentration-loss scenario; tasks 8.1 and 9.1.
- **Status:** pass.
- **Fixture/setup:** player-owned caster and one linked sphere in the dedicated world; preserve the existing GM session.
- **Visible player path:** submit the ordinary skill roll as the caster owner.
- **Expected visible result:** one GM-authoritative radial blast before the Token disappears.
- **Visual assertion:** no new UI surface; retain the existing player skill dialog.
- **State corroboration:** exact blast chat/damage delta and linked Actor/Token/marker removal on both clients; no duplicate after a competing request.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only.
- **Console/page errors:** none in the passing run.
- **Evidence:** In the same E2E-051 pass, the player-owned caster submitted the visible skill dialog. The GM observed exactly one new sentinel damage message and increased wounds; the linked sphere Actor, Token, and marker were absent. The player's request reached the active GM via the authenticated Actor update path.
- **Cleanup:** exact test-owned IDs in `finally`.
- **Result / unverified boundary:** Passed for the player-owned caster in the dedicated world.

### RV-05 — Failed Willenskraft disturbance

- **Trace:** concentration-loss scenario; task 9.2.
- **Status:** pass.
- **Fixture/setup:** caster with a concentrated sphere, a target sentinel at the sphere center, and an induced wound threshold that opens the existing Willenskraft disturbance dialog. The test sets a failing modifier and deterministic dice source.
- **Visible player path:** resolve the Willenskraft disturbance check as a failure.
- **Expected visible result:** one blast, then removal of matching application artifacts.
- **Visual assertion:** no new UI surface; existing disturbance dialog remains usable.
- **State corroboration:** exactly one sentinel blast damage message and increased wounds; sphere Actor, Token, and marker removed. The unit test checks preservation of unrelated applications.
- **`page.evaluate` use:** fixture setup, inspection, and cleanup only.
- **Console/page errors:** none in the passing run.
- **Evidence:** E2E-051 submitted the visible Willenskraft disturbance dialog with a failing result. Exactly one new sentinel damage message appeared and wounds increased; the linked sphere Actor, Token, and marker were absent.
- **Cleanup:** exact test-owned IDs in `finally`.
- **Result / unverified boundary:** Passed for Ignisphaero in the dedicated world.

## Teardown record

- **Created IDs removed:** E2E-051 records each created Actor, Token, ActiveEffect, Item, and Combat ID in `__ignisphaeroBaseline.created` and asserts them absent, including the GM, player, and Willenskraft concentration fixtures.
- **Settings, targets, documents, chat, map objects, and effects restored:** caster snapshot, ownership, active combats, pause state, dice source, and created ChatMessages restored in `finally`.
- **Termination/failure cleanup verified:** `finally` checks recorded IDs on success and failed attempts. Recovery after a killed process was not exercised.

## Final assessment

- **Passed cases:** RV-01 through RV-05. The final E2E-051 run passed 1/1 in 1.2 minutes, including deliberate, GM and player concentration-loss, duration-end, and failed Willenskraft paths. Existing E2E-048 concentration lifecycle passed 2/2.
- **Failed / blocked / not-run cases:** none required for this change.
- **Unexpected console diagnostics and disposition:** none in the final E2E run.
- **Runtime validation conclusion:** Concentration loss detonates the linked sphere once before cleanup in both GM and player paths. After the blast-error cleanup correction, the full unit suite passed 987/987, lint passed, and the restarted Foundry world passed E2E-051 (1/1) and E2E-048 (2/2). The earlier no-blast observation is superseded by the authored spell rule and retained only as evidence of the original gap.
