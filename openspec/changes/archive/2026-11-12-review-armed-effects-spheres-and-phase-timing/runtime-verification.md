# Runtime Verification: review-armed-effects-spheres-and-phase-timing

**Scope:** runtime-relevant  
**Status:** passed  
**World:** `ilaris-e2e-world-v14363-r1`  
**Server:** isolated copy at `http://127.0.0.1:30005`  
**Source revision:** `a248db75` plus this change's working tree

## Applicability

The change affects Foundry Item, ActiveEffect, and Actor sheets, a ranged attack, and Combat turn timing. These outcomes require the real runtime and rendered UI.

## Traceability

| Case  | Requirement scenario / task                                                     | Player-visible behavior                                                                    |
| ----- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| RV-01 | Pre-Effect disclosures are discoverable                                         | Collapsed card clearly opens with mouse and keyboard.                                      |
| RV-02 | Falkenauge effect can be inspected / Tiergeist ranged attack consumes its bonus | Effect shows resolved bonus and charge; next ranged roll includes bonus and spends charge. |
| RV-03 | Sphere sheet presents the actionable blast                                      | Compact sheet shows moving Token center, radius, damage and Detonieren tooltip.            |
| RV-04 | Existing Ignisphaero concentration behavior                                     | Concentration interruption detonates once and cleans artifacts.                            |
| RV-05 | Corpofesso turn-end clock                                                       | No award at turn start; progress and any point settle once at turn end before expiry.      |

## Preconditions and baseline

- **World / user / scene:** isolated full copy of `ilaris-e2e-world-v14363-r1` with independent system packs, GM plus player, existing E2E scene. The user's port 30000 world was not modified.
- **Actors, items, packs, and settings:** use the published E2E baseline for HatAlles, Testlauf-Held, and Testlauf-Npc; source spells in `Ilaris.zauberspruche-und-rituale`. Inspect state immediately before test setup.
- **Observed owned/source difference:** HatAlles's owned `Falkenauge Meisterschuss (Tiergeist)` Pre-Effects in the copied world differ from the configured compendium source. The test must leave that owned Item unchanged and use an explicitly named temporary source clone for the variant's mechanics. This review does not establish why the owned Item is stale or test compendium synchronization.
- **Baseline IDs/state to restore:** all fixture-created Actor, Item, Token, Combat, ActiveEffect, Region, and message IDs recorded by their E2E cases; shared baseline assertions must pass again after teardown.
- **Restart action:** lifecycle `Status` observed ready on port 30005; changed source files copied into the isolated system before rerunning browser cases. No compendium `_source/` data changed, so no pack step was required.
- **Foundry v14 API / wiki references consulted:** [AppV2 sheet context](https://foundryvtt.com/api/modules/foundry.applications.html), [Actor embedded documents](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument.getCenterPoint](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [`combatTurnChange`](https://foundryvtt.com/api/functions/hookEvents.combatTurnChange.html), [community API guide](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Affected surfaces:** shared Item Pre-Effect editor, generated ActiveEffect sheet, spell sphere Actor sheet.
- **Required order / placement:** disclosure in card header; armed summary above source/modifier controls; sphere name/status, center and blast profile, then Detonieren.
- **Must remain visible / unchanged:** existing Pre-Effect fields, normal creature sheets, generic ActiveEffect modifiers, ordinary Falkenauge behavior.
- **Shared vs. concrete ownership:** accordion is shared Item editor; armed summary belongs to custom ActiveEffect sheet; sphere branch belongs to creature sheet only when `flags.ilaris.spellSphere` exists.
- **Theme scope:** current Foundry dark theme, where screenshots expose the defects; no new palette.
- **Visual reference:** user's four review screenshots and the explicit order above.

## Cases

### RV-01 — Pre-Effect disclosure

- **Trace:** pre-effect-item-sheet-base scenario; task 3.1.
- **Status:** pass.
- **Fixture/setup:** open an owned spell with a collapsed armed combat Pre-Effect.
- **Visible player path:** open spell sheet; inspect collapsed card; click or press Enter on summary.
- **Expected visible result:** clear affordance and controls open.
- **Visual assertion:** header/chips and expanded body visible without clipping; capture screenshot.
- **State corroboration:** form values stay intact after close/reopen.
- **`page.evaluate` use:** inspection only.
- **Console/page errors:** E2E-033 diagnostics assertion passed.
- **Evidence:** `test-results/e2e-033-armed-combat-effec-df9e7-and-adjacent-bonus-controls-chromium/armed-attack-editor.png`; the visible summary chevron and expanded controls were inspected.
- **Cleanup:** restore owned Item if test changed it.
- **Result / unverified boundary:** E2E-033 editor case passed in the isolated world.

### RV-02 — Tiergeist armed attack

- **Trace:** armed-combat-effects scenarios; tasks 3.2 and 4.1.
- **Status:** pass.
- **Fixture/setup:** E2E-033 baseline, a uniquely named temporary `(Tiergeist)` compendium-source copy because HatAlles's owned copy is stale, and a ranged weapon. A separate-client case uses a player-owned defender who has no modification rights on the attacker.
- **Visible player path:** cast; open generated effect; make a ranged attack through the actual dialog.
- **Expected visible result:** final AT bonus and one charge shown; roll includes bonus and charge is spent once.
- **Visual assertion:** effect summary and roll details; capture screenshot.
- **State corroboration:** `system.ilarisArmedCombat` and effect deletion/decrement.
- **`page.evaluate` use:** fixture setup and state inspection only.
- **Console/page errors:** E2E-033 diagnostics assertions passed, including the defender's player page.
- **Evidence:** `test-results/e2e-033-armed-combat-effec-cbb8c-actor-for-one-ranged-attack-chromium/Falkenauge-Meisterschuss-(Tiergeist)-effect.png` and adjacent charged/consumed screenshots. The separate-client case checks the player lacks attacker ownership, clicks visible no-defense, and observes the attacker's charge disappear.
- **Cleanup:** exact test-created IDs.
- **Result / unverified boundary:** The owner-routed fix passed the separate-client case and the focused `(Tiergeist)` variant after test fixture correction. Other E2E-033 cases passed in the preceding full affected run. The separate-client check used a GM attacker and a player defender; a non-GM attacker against a different non-GM defender was not tested. Owned-item compendium synchronization remains outside this change.

### RV-03 — Sphere sheet

- **Trace:** detonatable-spell-spheres scenarios; task 3.3.
- **Status:** pass.
- **Fixture/setup:** E2E-051 sphere on a scene, move linked Token.
- **Visible player path:** open sphere sheet, inspect summary and Detonieren tooltip.
- **Expected visible result:** current center, correct radius and damage; no generic creature blocks.
- **Visual assertion:** compact sheet plus tooltip, capture screenshot.
- **State corroboration:** linked TokenDocument center and sphere profile.
- **`page.evaluate` use:** fixture setup/state inspection only.
- **Console/page errors:** E2E-051 diagnostics assertion passed.
- **Evidence:** `test-results/e2e-051-ignisphaero-action.png`; screenshot inspected for readable Foundry-theme text, compact height, blast summary and action placement. E2E verifies updated Token center after movement.
- **Cleanup:** E2E-051 fixture cleanup.
- **Result / unverified boundary:** E2E-051 passed. The ordinary creature sheet remains on the original branch.

### RV-04 — Ignisphaero concentration

- **Trace:** existing detonatable-spell-spheres interruption scenario; task 1.3.
- **Status:** pass.
- **Fixture/setup:** configured Ignisphaero with `requiresConcentration: true`.
- **Visible player path:** cast, interrupt concentration through existing UI path.
- **Expected visible result:** one detonation, then sphere/marker cleanup.
- **Visual assertion:** chat and map outcome; capture screenshot if test supports it.
- **State corroboration:** no remaining linked documents.
- **`page.evaluate` use:** fixture setup/inspection only.
- **Console/page errors:** E2E-051 diagnostics assertion passed.
- **Evidence:** E2E-051 asserts a single concentration-loss detonation with damage and linked artifact cleanup. Both source Ignisphaero and the checked owned copy have `requiresConcentration: true`.
- **Cleanup:** exact fixture IDs.
- **Result / unverified boundary:** E2E-051 passed; the reported unchecked flag was not reproduced in the current authored data.

### RV-05 — Corpofesso turn end

- **Trace:** physical-exertion-effects modified scenarios; tasks 3.4 and 4.3.
- **Status:** pass.
- **Fixture/setup:** started Encounter with Corpofesso effect and known interval.
- **Visible player path:** advance into owner's turn, inspect progress; advance out, inspect progress and Erschöpfung.
- **Expected visible result:** unchanged on entry, one settlement on exit, final phase before expiry.
- **Visual assertion:** Effects tab timing/health and Encounter state; capture screenshot.
- **State corroboration:** effect progress and direct health value.
- **`page.evaluate` use:** fixture setup/inspection only.
- **Console/page errors:** E2E-047 and E2E-052 diagnostics assertions passed.
- **Evidence:** E2E-047 checks unchanged progress on entry and one settlement at owner turn end; E2E-052 checks DH\* interval changes. Focused combat-turn unit tests assert final-phase ordering and rewind behavior.
- **Cleanup:** exact fixture IDs and restored baseline.
- **Result / unverified boundary:** E2E-047 (two cases) and E2E-052 (two cases) passed in the isolated world.

## Teardown record

- **Created IDs removed:** E2E-033/047/051/052 fixture-created Items, ActiveEffects, Actors, Tokens, Combatants, Regions and messages are removed by recorded IDs or precise Actor snapshots in case teardown.
- **Settings, targets, documents, chat, map objects, and effects restored:** each case asserts the canonical baseline after cleanup; the stale owned `(Tiergeist)` Item was not modified.
- **Termination/failure cleanup verified:** ordinary pass/failure teardown ran, including after the strict-baseline failure in the first full run. Forced process termination was not exercised.

## Final assessment

- **Passed cases:** RV-01 through RV-05. The 12-case affected E2E run passed 11 cases and exposed the stale owned `(Tiergeist)` fixture. The corrected focused source-copy case then passed; all required cases have a passing run with their final code and fixture.
- **Failed / blocked / not-run cases:** none remain for this change. The first strict-baseline Tiergeist failure was diagnosed as owned/source drift and the owned Item remains unchanged.
- **Unexpected console diagnostics and disposition:** no unexpected browser console or page errors in passing cases. The initial non-escalated Playwright launch failed at Windows browser startup, before reaching Foundry; rerun with browser permission succeeded.
- **Runtime validation conclusion:** passed on the isolated Foundry v14 world. Independent review gate: PASS_WITH_NOTES after the final fixture adjustment. The passing source-copy test does not establish that HatAlles's stale owned `(Tiergeist)` spell works; its reimport/update requires a separate check.
