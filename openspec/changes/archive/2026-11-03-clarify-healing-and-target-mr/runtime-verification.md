# Runtime Verification: clarify-healing-and-target-mr

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** isolated baseline copy on `http://127.0.0.1:30001`
**Source revision:** `working tree`

## Applicability

Healing chat and the rendered supernatural dialog change visible Foundry behavior. Both paths were exercised in the isolated Foundry baseline world.

## Traceability

| Case  | Requirement scenario / task                           | Player-visible behavior                                                                       |
| ----- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| RV-01 | Healing chat names affected health pool; tasks 4.1    | Healing chat names Wunden, Erschöpfung, or restored LEP and the correct pool changes.         |
| RV-02 | Casting dialog presents resolved difficulty; task 4.2 | Resolved challenge shows only the target-owned final MR and uses the same numeric difficulty. |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`; GM and target player.
- **Actors, items, packs, and settings:** `HatAlles`, Balsam Salabunde and MR test spells, healing damage types, LEP setting, target-selection setting.
- **Baseline IDs/state to restore:** E2E-030/039 actor snapshots, created items/effects, settings, chat, and dice state are restored by teardown.
- **Restart action:** `Restart`, after code/template changes; parent coordinates the shared server.
- **Foundry v14 API / wiki references consulted:** Actor, ChatMessage, and ApplicationV2 documentation at `https://foundryvtt.com/api/v14/`; community helper guidance at `https://foundryvtt.wiki/en/development/api`.

## UI acceptance contract

- **Affected surface(s):** healing chat message and supernatural casting dialog.
- **Required order / placement:** target-MR subsection remains after target selection and before maneuvers.
- **Must remain visible / unchanged:** selected target, pending MR request, numeric challenge and cast difficulty remain functional; resolved state shows `Magieresistenz des Ziels: N` without component arithmetic.
- **Shared vs. concrete ownership:** shared damage/healing behavior formats chat; supernatural dialog template owns MR presentation.
- **Theme scope:** `not applicable`; no theme-sensitive styling changed.
- **Visual reference:** E2E-039 screenshot artifacts from the coordinated runtime run.

## Cases

### RV-01 — Pool-aware healing feedback

- **Trace:** Healing chat names the affected health pool; task 4.1.
- **Status:** `passed`
- **Fixture/setup:** E2E-030 uses the visible Balsam cast with wound, LEP, and exhaustion modes; the exhaustion scenario resolves the configured healing behavior to Erschöpfung.
- **Visible player path:** open Balsam, choose the test actor, and cast through the dialog.
- **Expected visible result:** threshold mode names Wunden, exhaustion mode names Erschöpfung, and LEP mode says restored LEP without claiming wound thresholds; the corresponding health value changes by the existing calculation.
- **Visual assertion:** inspect the resulting chat message text; no dialog layout change.
- **State corroboration:** compare actor health before and after casting.
- **`page.evaluate` use:** fixture setup and actor/chat inspection only; casting uses the visible dialog control.
- **Console/page errors:** None in the passing browser case.
- **Evidence:** `e2e/cases/e2e-030-pre-effect-healing/e2e-030-pre-effect-healing.spec.ts`.
- **Cleanup:** restore the actor, LEP and damage-type settings, dice source, chat, and imported item.
- **Result / unverified boundary:** E2E-030 passed for wound, exhaustion, and LEP feedback in the isolated Foundry world.

### RV-02 — Resolved target MR

- **Trace:** Casting dialog presents and uses the resolved difficulty; task 4.2.
- **Status:** `passed`
- **Fixture/setup:** E2E-039 uses separate GM and target-player sessions and deterministic MR response.
- **Visible player path:** open spell, select target, request MR, and accept the target’s visible roll.
- **Expected visible result:** resolved section shows `Magieresistenz des Ziels: N` with no component breakdown; spell cast retains the same numeric difficulty.
- **Visual assertion:** inspect the dialog screenshot in light and dark modes.
- **State corroboration:** inspect challenge difficulty and cast outcome.
- **`page.evaluate` use:** fixture setup, controlled target response, challenge inspection, and cleanup only; the spell and target roll use visible controls.
- **Console/page errors:** None in the passing browser case.
- **Evidence:** `e2e/cases/e2e-039-target-magic-resistance/e2e-039-target-magic-resistance.spec.ts`.
- **Cleanup:** restore actor, settings, dice, chat, effect/item, and both sessions.
- **Result / unverified boundary:** E2E-039 passed 3/3 after the caster-energy fixture was made deterministic; the resolved MR field shows only the target's final value.

## Teardown record

- **Created IDs removed:** E2E fixture teardowns removed recorded temporary Items, effects, and chat messages.
- **Settings, targets, documents, chat, map objects, and effects restored:** The target selection, dice source, theme, and caster energy were restored by teardown.
- **Termination/failure cleanup verified:** E2E-039 passed all three cases after the energy setup/restore fix; E2E-030 passed in the broad run.

## Final assessment

- **Passed cases:** RV-01 and RV-02.
- **Failed / blocked / not-run cases:** None in the final focused cases. The broad run's sole E2E-039 failure was a zero-energy fixture, corrected and rerun 3/3.
- **Unexpected console diagnostics and disposition:** No product error in passing cases.
- **Runtime validation conclusion:** Pool-aware healing feedback and final target MR presentation are verified.
