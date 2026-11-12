# Runtime Verification: configure-concentration-check-skill

**Scope:** runtime-relevant
**Status:** complete
**World:** isolated clean copy `C:\Users\padiq\AppData\Local\FoundryVTT-Ilaris-E2E-Clean-20261111\Data`, world `ilaris-e2e-world-v14363-r1`, server `http://127.0.0.1:30001`
**Source revision:** working tree on 2026-11-11; no commit recorded

## Applicability

The change adds a world setting, a visible selector and damage-triggered roll behavior. Both the GM and player routes require runtime evidence.

## Traceability

| Case  | Requirement scenario / task                                                                                    | Player-visible behavior                                                                               |
| ----- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| RV-01 | settings: default, GM alternative, unavailable; tasks 4.1, 4.3                                                 | Selector ordering, skill and talent choices, persistence, unavailable value and reset                 |
| RV-02 | settings: player cannot change; tasks 4.1, 4.3                                                                 | Player cannot edit or reset the world selection                                                       |
| RV-03 | concentration: default, selected skill, owned/unowned talent; tasks 4.2, 4.3                                   | Damage opens the chosen check with the correct PW/PWT and difficulty; success preserves concentration |
| RV-04 | concentration: selected entry cannot be resolved, missing configured check, failed disturbance; tasks 4.2, 4.3 | GM sees explicit fallback and failed check removes its own concentration                              |
| RV-05 | concentration: fallback cannot be completed; tasks 4.2, 4.3                                                    | Cancel leaves the check unresolved with a warning                                                     |

## Preconditions and baseline

- **World / users / scene:** isolated copy at `C:\Users\padiq\AppData\Local\FoundryVTT-Ilaris-E2E-Clean-20261111\Data`; world `ilaris-e2e-world-v14363-r1`; server port `30001`; scene `NUEDEFAULTSCENE0`; users `e2e-gm` and `e2e-player`. The original user world on port `30000` was not modified.
- **Actors, items, packs, and settings:** Baseline actors `HatAlles` and `Testlauf-Held` were cloned per case. The configured-choice fixture used pack `Ilaris.fertigkeiten-und-talente` with `Selbstbeherrschung`, `Zähigkeit`, and `Willenskraft`, plus spell `Fulminictus Donnerkeil` from `Ilaris.zauberspruche-und-rituale`. The settings case selected one skill and one talent, exercised a stale UUID, and reset to the empty-string standard. GM and player-editable settings were snapshotted and restored.
- **Baseline IDs/state to restore:** Record every created actor, token, effect and chat ID and the exact setting snapshots; restore player targets and dice override if changed. Cleanup must run on failure and detect leftovers after termination.
- **Restart action:** Helper `Status` confirmed 30001 unavailable, then `Start` launched the isolated copy with a temporary CLI config wrapper. No compendium sources changed. After the settings-label fix, the dialog/template were copied into the isolated system. The parent agent stopped the previous listener through the current helper and started the refreshed copy. After validation, the parent agent stopped the clean-copy listener (PID `29516`) through the updated helper; a subsequent helper `Status` confirmed port 30001 is not reachable.
- **Foundry v14 API / wiki references consulted:** [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [updateDocument hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), [community API index](https://foundryvtt.wiki/en/development/api) (index unavailable as readable text during proposal review).

## UI acceptance contract

- **Affected surfaces:** Ilaris settings, General tab; concentration and GM Probenwert dialogs.
- **Required order / placement:** Konzentrationsprobe immediately follows alternative ranged-dodge control in its own matching label/control row. Skill/talent choices identify type and name.
- **Must remain visible / unchanged:** Hint names Selbstbeherrschung (Willenskraft) and GM value for unavailable entries; stale selection stays visible. Controls must remain visible without clipping at normal and narrow widths.
- **Shared vs. concrete ownership:** existing settings row and roll dialog patterns; General owns the placement.
- **Theme scope:** one current theme; no theme-specific changes in contract.
- **Visual reference:** written UI acceptance contract in `design.md`. Capture and inspect screenshots of settings, check and fallback.

## Cases

### RV-01 — GM selection, persistence, unavailable value and reset

- **Trace:** settings scenarios Default and reset, GM selects an alternative, Configured entry becomes unavailable; tasks 4.1, 4.3.
- **Status:** pass
- **Fixture/setup:** Snapshot all dialog-editable GM settings before a global reset; seed a stale UUID only as isolated setup.
- **Visible player path:** Open configuration and Ilaris settings, General. Inspect default and choose a skill, save, dismiss reload confirmation, reopen and inspect. Repeat with talent. Reopen with stale value. Reset via confirmation and save; reopen.
- **Expected visible result:** Correct names and kinds, retained saved selection, explicit unavailable value and default after reset. Setting follows ranged dodge; hint describes default and fallback.
- **Visual assertion:** Captured and inspected `evidence/concentration-settings-gm.png` after the selector-label fix. The selected default reads `Standard: Willenskraft` without clipping; the hint remains legible, and Konzentrationsprobe follows the alternative ranged-dodge control.
- **State corroboration:** Stored UUID matches each chosen option; stale UUID stays unchanged until explicitly replaced; reset stores empty string.
- **`page.evaluate` use:** fixture setup, exact setting snapshots and persisted state inspection only.
- **Console/page errors:** The settings case's browser diagnostic assertion passed with no warnings, errors, or page errors.
- **Evidence:** `e2e/cases/e2e-062-settings-layout/e2e-062-concentration-settings.spec.ts`; screenshots `evidence/concentration-settings-gm.png` and `evidence/concentration-settings-player.png`.
- **Cleanup:** restore all captured editable settings, close applications; verify baseline.
- **Result / unverified boundary:** Post-fix settings E2E passed (1 passed, 56.8s, exit 0): GM skill/talent selection, persistence, stale value, reset, and player settings route all completed with restoration and baseline checks. No remaining RV-01 boundary.

### RV-02 — Player permissions

- **Trace:** Player cannot change world setting; tasks 4.1, 4.3.
- **Status:** pass
- **Fixture/setup:** GM selects a non-default value. Log in as `e2e-player` separately.
- **Visible player path:** Open player Ilaris settings and General, invoke player reset and save.
- **Expected visible result:** Concentration world setting absent or read-only; reset is limited to player settings.
- **Visual assertion:** Captured and inspected `evidence/concentration-settings-player.png`; only player-local settings and the player-scoped reset are visible. The concentration world selector is absent.
- **State corroboration:** world selection remains the exact GM-set UUID.
- **`page.evaluate` use:** setup and inspection only.
- **Console/page errors:** Same passing settings E2E diagnostic assertion; no browser warning, error, or page error.
- **Evidence:** `e2e/cases/e2e-062-settings-layout/e2e-062-concentration-settings.spec.ts`; player screenshot `evidence/concentration-settings-player.png`.
- **Cleanup:** restore exact GM and player settings and sessions.
- **Result / unverified boundary:** Player reset/save preserved the GM's selected UUID; cleanup restored the player-editable settings and the baseline assertion passed.

### RV-03 — Standard, skill and owned/unowned talent checks

- **Trace:** Default check, Selected skill, Selected talent is owned or unowned, Successful disturbance preserves concentration; tasks 4.2, 4.3.
- **Status:** pass
- **Fixture/setup:** Separate cloned target actors with recorded skill PW and talent PWT, concentration effect and deterministic dice. Record created IDs and configuration. Use real player damage path as in E2E-051.
- **Visible player path:** For each selection (empty standard, skill, owned talent, unowned talent), inflict positive damage through a visible action, inspect the opened check and roll it successfully.
- **Expected visible result:** Correct selected name, PW for skill and unowned talent, PWT for owned talent, difficulty 16 + 4 per wound; no fallback merely for unowned talent.
- **Visual assertion:** Captured and inspected `evidence/concentration-default.png`, `evidence/concentration-skill.png`, `evidence/concentration-owned-talent.png`, and `evidence/concentration-unowned-talent.png`; check name, base modifier and difficulty are visible.
- **State corroboration:** Each damage event opens exactly one check and success preserves the concentration effect; record exact IDs and values.
- **`page.evaluate` use:** fixture creation, deterministic dice setup, state inspection and cleanup only; never invoke damage or roll.
- **Console/page errors:** The five-mode case's browser diagnostics array remained empty; no page errors or browser console warnings/errors were reported.
- **Evidence:** `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-configured-concentration.spec.ts`; four screenshots under `evidence/`.
- **Cleanup:** Remove only recorded actor, token, chat and effect IDs; restore setting, targets and dice.
- **Result / unverified boundary:** Final six-mode configured-concentration suite passed serially (6 passed, 3.0m, exit 0), including default, skill, owned/unowned talent, missing selection, and no active GM. Exact cleanup and baseline assertions passed.

### RV-04 — Missing selection and failure

- **Trace:** Selected entry cannot be resolved, Missing configured check requires a GM-provided value, Failed disturbance; tasks 4.2, 4.3.
- **Status:** pass
- **Fixture/setup:** Configure missing UUID or remove matching Actor skill from cloned target; set up concentration and record IDs.
- **Visible player path:** Player causes positive damage on GM-owned target. GM sees fallback, enters a low value, opens and rolls check.
- **Expected visible result:** Fallback identifies selected check or unavailable selection, never silently changes to Willenskraft; check shows entered value and wound-derived difficulty; failure ends concentration.
- **Visual assertion:** Captured and inspected `evidence/concentration-missing-fallback.png` and `evidence/concentration-missing-check.png`; fallback names the unavailable selection and the opened check shows its value and wound difficulty.
- **State corroboration:** Check exact effect removal and preservation of unrelated application; verify detonation if sphere fixture used.
- **`page.evaluate` use:** fixture setup and post-action inspection/cleanup only.
- **Console/page errors:** Covered by the five-mode case's empty browser diagnostics assertion.
- **Evidence:** `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-configured-concentration.spec.ts`; missing-selection screenshots under `evidence/`.
- **Cleanup:** Remove only recorded IDs; restore setting, targets and dice.
- **Result / unverified boundary:** Missing selection prompted the GM and a failed entered check removed the exact concentration effect. The final configured-concentration suite verified cleanup and baseline.

### RV-05 — Cancelled fallback

- **Trace:** Fallback cannot be completed; tasks 4.2, 4.3.
- **Status:** pass
- **Fixture/setup:** Missing configured selection and GM-owned concentrating target.
- **Visible player path:** Existing E2E-051 regression mode `cancel` closes the GM value prompt without submitting; the test asserts the manual-handling warning and that the concentration effect remains.
- **Expected visible result:** Warning says manual handling is required; no success or failure is claimed.
- **Visual assertion:** The fallback prompt was visually inspected in `evidence/concentration-missing-fallback.png`; the no-active-GM warning surface was visually inspected in `evidence/concentration-no-active-gm-warning.png`. The cancellation warning is asserted in the visible UI, but has no dedicated screenshot.
- **State corroboration:** concentration remains and no roll is created.
- **`page.evaluate` use:** fixture setup and state inspection/cleanup only.
- **Console/page errors:** Existing regression asserts the expected console warning for cancellation; the test passed. No other diagnostics were reported.
- **Evidence:** `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts`, mode `cancel`; fallback and warning screenshots under `evidence/`.
- **Cleanup:** Remove exact created IDs; restore settings and targets.
- **Result / unverified boundary:** The existing five-mode E2E-051 concentration regression passed (5 passed, 1.7m, exit 0), including cancellation and distinct multiple requests. The no-active-GM case also passed: it closed the actual GM client, waited for `e2e-gm.active === false`, then asserted the exact player warning `Nicht verfügbare Auswahl (Compendium.Ilaris.missing.invalid) ist nicht verfügbar. Ohne aktive Spielleitung wurde die Konzentrationsprobe nicht gewürfelt; sie muss manuell abgewickelt werden.`, no concentration-check dialog/message, and the preserved concentration effect. It then reconnected the GM and completed ID-based cleanup.

## Teardown record

- **Created IDs removed:** All passing E2E cases ran `finally` cleanup using their recorded IDs. Recovery after an earlier failed no-GM attempt removed exact actors `O4HwyaAxsLIQdA73` and `B1p9OPfmLvZGeMCM`, tokens `WgnOZolYxLzQebEJ` and `53JPt8WzfxDOoLmg` in scene `NUEDEFAULTSCENE0`, target effect `sb1kiefH9f4fjuJ1`, and chat messages `abGeCGTf6w3V2n9i` and `cnsxBON4hQycuU7Z` through Foundry APIs. Post-cleanup inspection confirmed none remained.
- **Settings, targets, documents, chat, map objects, and effects restored:** Restored the evidenced baseline `useTargetSelection=false` and `defaultConcentrationCheck=""`; final GM/player settings and fixture cleanup passed baseline assertions.
- **Termination/failure cleanup verified:** The initial failed no-GM run exposed a reconnect cleanup defect; exact leftovers were identified read-only, removed, and the test cleanup was repaired. The final no-GM pass verified reconnect, exact-ID removal, settings restoration, and baseline. Process termination recovery beyond this case was not exercised.

## Manual confirmation

None.

## Final assessment

- **Passed cases:** RV-01–RV-05.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** No unexpected Foundry browser diagnostics were observed. The no-active-GM warning was asserted exactly. Node emitted environment-level `NO_COLOR`/`FORCE_COLOR` warnings only.
- **Runtime validation conclusion:** All listed runtime cases passed in the isolated clean world, the test data was restored, and the isolated server is stopped. The original user world and port 30000 remained untouched; no behavior boundary remains for this change.
