# Runtime Verification: add-dh-bonus-spell-effects

**Scope:** runtime-relevant

**Status:** passed

**World:** `ilaris-e2e-world-v14363-r1`

**Server:** `http://127.0.0.1:30000`
**Source revision:** `d6d02e3e` plus this change's uncommitted work

## Applicability

The change affects spell compendium Items, the Pre-Effect editor, Actor DH\*, ActiveEffects, target selection, and Encounter exhaustion. Each requires evidence from a running Foundry world.

## Traceability

| Case  | Requirement scenario / task                                                                                                 | Player-visible behavior                                                              |
| ----- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| RV-01 | `spell-pre-effect-data`: Movimento variants and Weg des Windes; `supernatural-pre-effects`: Armor burden precedes the bonus | Cast buff, inspect the target's final DH\* and effect duration                       |
| RV-02 | `spell-pre-effect-data`: Lied des Wanderers; task 4.2                                                                       | Read the GM decision note, select one target, cast without a zone                    |
| RV-03 | `physical-exertion-effects`: DH* value changes with a buff; DH* interval awards direct exhaustion                           | Encounter phases preserve Corpofesso progress and use current DH\*                   |
| RV-04 | `supernatural-pre-effects`: Authoring roundtrip keeps the rule; task 2.4/3.1                                                | Editor shows DH\*, stepped amplification, and interval source in the specified order |
| RV-05 | `supernatural-pre-effects`: Active effects determine the factor                                                             | DH\* returns to its prior value when the buff expires or is removed                  |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`, GM; scene and actor fixtures to be recorded by the E2E case before mutation.
- **Actors, items, packs, and settings:** Use the packed spell Items, a test Held with known armor burden and DH\*, one target Token, and a started Encounter for Corpofesso. Capture the world's stacking setting and Actor health before each case.
- **Baseline IDs/state to restore:** Record created Actor, Token, ActiveEffect, Combat, and chat IDs; restore selected targets and settings in `finally`.
- **Restart action:** Initial `Status` confirmed Foundry ready. `PackAndRestart` completed successfully after `_source/` changes and relaunched the world on port 30000. Inspect packed Items in the E2E case.
- **Foundry v14 API / wiki references consulted:** [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [`updateDocument`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), [`combatTurn`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html), [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html), [`foundry.utils.getProperty`](https://foundryvtt.com/api/v14/functions/foundry.utils.getProperty.html), and the [community wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Affected surfaces:** Spell Item sheet and its Pre-Effect editor; supernatural cast/target dialog; target Actor sheet's DH\* and ActiveEffect list.
- **Required order / placement:** In the modifier target list, DH\* follows GS. The Add/Multiply operation appears beside the modifier value, and stepped factor fields are beside existing Mächtige Magie fields. On base supernatural Items, the new physical-exertion section follows semantic modifiers and precedes summon sections; its interval-source input appears when enabled. Lied's interpretation note appears in its visible spell description, while the normal single-person target selector is used.
- **Must remain visible / unchanged:** Existing modifier, duration, and targeting controls; other spells' zone handling. The Lied cast must not show zone placement.
- **Shared vs. concrete ownership:** Generic editor fields belong to the shared Pre-Effect partial; Lied's target type and German note belong to its source Item.
- **Theme scope:** One current theme is sufficient; no theme-sensitive CSS change is planned.
- **Visual reference:** Written acceptance criteria in the proposal/design; capture and inspect real Foundry screenshots during E2E.

## Cases

### RV-01 — DH\* buff from a packed spell

- **Trace:** `spell-pre-effect-data`: Movimento variants and Weg des Windes; `supernatural-pre-effects`: Armor burden precedes the bonus.
- **Status:** pass
- **Fixture/setup:** Packed source Item, test Held and Token with known post-armor DH\*.
- **Visible player path:** Open spell from Actor sheet, select target in the cast dialog, choose relevant Mächtige Magie QS, cast, inspect target sheet.
- **Expected visible result:** Final DH* equals post-armor DH* times factor 2/3/4; timed effect is visible.
- **Visual assertion:** Target DH\* and effect row visible without clipping; screenshot path to record.
- **State corroboration:** Effect's semantic modifier, duration, and Actor prepared DH\*.
- **`page.evaluate` use:** Fixture setup, document inspection, and cleanup only.
- **Console/page errors:** Collect and classify all unexpected warnings/errors.
- **Evidence:** E2E-052 casts packed Movimento Dauerlauf through the visible dialog and checks doubled DH* and its 7680-phase timing. The packed source checks cover both Movimento variants, Weg des Windes, and Lied. Factor 3/4 at higher Mächtige Magie QS are covered by unit tests. See `evidence/lied-buffed-dh.png` for the same visible DH* presentation.
- **Cleanup:** Remove only recorded fixture/effect IDs and restore baseline.
- **Result / unverified boundary:** Pass for runtime factor 2; higher QS factors are unit-verified.

### RV-02 — Lied uses one target and no zone

- **Trace:** `spell-pre-effect-data`: Lied des Wanderers; task 4.2.
- **Status:** pass
- **Fixture/setup:** Packed Lied Item, one eligible listener Token, baseline Region/Template IDs.
- **Visible player path:** Open Lied Item text, inspect the German decision note, choose one listener in normal target selection, cast.
- **Expected visible result:** One listener gains factor-2 DH\*; no zone placement UI or zone document appears.
- **Visual assertion:** Text note, target selection, and result visible; screenshot path to record.
- **State corroboration:** `system.ziel: "Einzelperson"`, target effect, unchanged Region/Template IDs.
- **`page.evaluate` use:** Fixture setup, document inspection, and cleanup only.
- **Console/page errors:** Collect and classify.
- **Evidence:** E2E-052 selects one listener through the normal target dialog, casts Lied, asserts no Region is created and DH* doubles. The German adjudication note is shown in `evidence/lied-visible-rule.png` and `evidence/lied-visible-rule-right.png`; the resulting DH* is shown in `evidence/lied-buffed-dh.png`. The expanded Actor-sheet rule row is wider than its tab (812 px versus 667 px) but can be scrolled horizontally. E2E opens the Item sheet through the visible edit icon and checks the complete note in its vertically scrollable description; `evidence/lied-item-rule-note-start.png` and `evidence/lied-item-rule-note-end.png` show that path.
- **Cleanup:** Remove recorded effects and restore targets/fixtures.
- **Result / unverified boundary:** Pass. GM judgment of listener eligibility remains manual by design. The expanded Actor-sheet text requires horizontal scrolling; the Item sheet shows the complete rule text.

### RV-03 — Corpofesso reads current DH\*

- **Trace:** `physical-exertion-effects`: DH* value changes with a buff and DH* interval awards direct exhaustion.
- **Status:** pass
- **Fixture/setup:** Corpofesso target with known DH\* and progress in a started Encounter.
- **Visible player path:** Cast Corpofesso, advance eligible turns, cast a DH\* buff, advance turns, remove/expire buff, advance again; inspect health/effects on the Actor sheet.
- **Expected visible result:** Progress survives the value changes; Erschöpfung occurs only at the current threshold and at most once per eligible phase.
- **Visual assertion:** Health and effect state visible; screenshot path to record.
- **State corroboration:** Fixed `intervalSource`, progress, exhaustion, Combat turn/round.
- **`page.evaluate` use:** Fixture setup, read-only inspection, and cleanup only; central casts/turn advancement through UI.
- **Console/page errors:** Collect and classify.
- **Evidence:** E2E-052 advances the Encounter through a buffed DH* interval, natural buff expiry, and the next base-DH* phase; progress is preserved and exhaustion is awarded at the then-current threshold. E2E-047 passes both regression cases with a persistent KO-derived DH\* fixture.
- **Cleanup:** Restore health, delete recorded effects/Combat, restore baseline.
- **Result / unverified boundary:** Pass.

### RV-04 — Editor field order and roundtrip

- **Trace:** `supernatural-pre-effects`: Authoring roundtrip keeps the rule; tasks 2.4 and 3.1.
- **Status:** pass
- **Fixture/setup:** Temporary editable spell Item with a non-instant Pre-Effect.
- **Visible player path:** Open Item sheet, configure DH\*, step fields, and interval source, save and reopen.
- **Expected visible result:** Values persist and fields appear in the specified order.
- **Visual assertion:** Inspect screenshot for field order, duplicate controls, and clipping; record path.
- **State corroboration:** Saved Item `preEffects` data.
- **`page.evaluate` use:** Fixture creation, inspection, and cleanup only.
- **Console/page errors:** Collect and classify.
- **Evidence:** E2E-052 edits the factor increment and an MU interval path in a temporary Item, waits for sheet re-render, closes and reopens it, then verifies persisted values. `evidence/dh-pre-effect-modifier.png` and `evidence/dh-pre-effect-interval.png` show the field order and readable path control. The initial 18 px path input found during screenshot review was repaired with a stacked input and hint.
- **Cleanup:** Delete only temporary Item ID.
- **Result / unverified boundary:** Pass; no clipping in the final editor screenshots.

### RV-05 — DH\* reverts after effect termination

- **Trace:** `supernatural-pre-effects`: Active effects determine the factor.
- **Status:** pass
- **Fixture/setup:** Target with baseline DH\* and one applied buff.
- **Visible player path:** Observe buffed DH\*, end or remove its ActiveEffect through Foundry UI, observe Actor sheet again.
- **Expected visible result:** DH\* returns to the baseline value without changing KO or WS.
- **Visual assertion:** Before/after Actor sheet values and effect row; screenshot path to record.
- **State corroboration:** Effect absent/inactive and prepared DH\* restored.
- **`page.evaluate` use:** Fixture setup, document inspection, and cleanup only.
- **Console/page errors:** Collect and classify.
- **Evidence:** E2E-052 checks DH\* while Lied is active, through its final eligible Encounter phase, after natural expiry, and after a separate Movimento cast.
- **Cleanup:** Restore baseline.
- **Result / unverified boundary:** Pass.

## Teardown record

- **Created IDs removed:** E2E-052 records and deletes its temporary world Item, Actor Items, ActiveEffects, Combat, Tokens, and chat entries; E2E-047 restores its fixtures.
- **Settings, targets, documents, chat, map objects, and effects restored:** Both cases pass their baseline checks after cleanup. The target-selection setting and Actor snapshots are restored.
- **Termination/failure cleanup verified:** Cleanup executes in `finally`; both successful and earlier failed diagnostic runs restored the baseline.

## Manual confirmation

| Tester | Verified behavior                                  | Result         | Remaining automated or unverified boundary                      |
| ------ | -------------------------------------------------- | -------------- | --------------------------------------------------------------- |
| None   | Automated Foundry/Playwright verification was used | not applicable | GM adjudication of listener eligibility is intentionally manual |

## Final assessment

- **Passed cases:** RV-01 through RV-05. E2E-052 passed both tests; E2E-047 passed both regression tests.
- **Failed / blocked / not-run cases:** None. The factor-3/4 runtime cast is outside this E2E and covered by unit tests.
- **Unexpected console diagnostics and disposition:** The final E2E run produced no unexpected browser warnings or errors. An obsolete `Scene.templates` read in the test caused a Foundry v14 deprecation warning and was removed.
- **Runtime validation conclusion:** The Foundry player paths and editor roundtrip meet the acceptance contract.
