# Runtime Verification: add-armor-protection-modifiers

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** worktree based on `b3d00a19`

## Applicability

_Armatrutz_ creates a persistent Active Effect on a selected Actor. Its
semantic RS contribution changes the rendered/effective WS\* used by the shared
damage resolver, and it must disappear with the effect. Runtime verification is
therefore required in addition to unit coverage.

## Traceability

| Case  | Requirement scenario / task       | Player-visible behavior                                                         |
| ----- | --------------------------------- | ------------------------------------------------------------------------------- |
| RV-01 | Armatrutz increases RS; Tasks 3–4 | A player casts Armatrutz on a target and the target gains effective protection. |
| RV-02 | Tasks 4–5                         | Removing the effect restores the prior threshold; damage uses the changed WS\*. |

## Preconditions and baseline

- **World / user / scene:** Local `ilaris-e2e-world-v14363-r1`; GM plus target
  owner, with a selectable Held Actor in the E2E Scene.
- **Actors, items, packs, and settings:** Armatrutz from
  `Ilaris.zauberspruche-und-rituale`; standard non-LEP damage behavior.
- **Baseline IDs/state to restore:** Record created ActiveEffect/chat IDs and
  the selected target's baseline WS\*/wounds; remove only the created effect and
  restore target selection after the case.
- **Restart action:** `PackAndRestart`, because Armatrutz compendium `_source/`
  data changes.
- **Foundry v14 API / wiki references consulted:** Actor `prepareData`,
  `allApplicableEffects`, embedded document APIs, and ActiveEffect lifecycle;
  Foundry community Active Effects primer.

## UI acceptance contract

Not applicable. This change introduces no new rendered sheet/dialog control;
it uses the existing supernatural cast and target-selection flow.

## Cases

### RV-01 — Successful cast adds semantic protection

- **Trace:** `Armatrutz increases RS`; Tasks 3–4.
- **Status:** passed
- **Fixture/setup:** A Held caster with Armatrutz and a selected Held target
  with recorded WS\*.
- **Visible player path:** Open the caster sheet, start Armatrutz, select the
  target through the existing target control, resolve a successful cast, and
  inspect the target's existing derived-value display/effect list.
- **Expected visible result:** The target has an Armatrutz Active Effect and its
  effective whole-body protection is one higher (plus one at every two selected
  Mächtige-Magie QS).
- **Visual assertion:** Not applicable; no new layout/control is introduced.
- **State corroboration:** Inspect the created effect's semantic modifier,
  duration `64`, and prepared WS\*.
- **`page.evaluate` use:** Setup, state inspection, and cleanup only; it must
  not cast or select/submit the central player action.
- **Console/page errors:** No application errors observed. The runner emitted only
  Node's existing `NO_COLOR`/`FORCE_COLOR` environment warning.
- **Evidence:** `npx playwright test e2e/cases/e2e-046-armatrutz-armor-protection/e2e-046-armatrutz-armor-protection.spec.ts --reporter=list` passed on the local world (29.8 s). The visible cast created an `rs: "1"` effect with duration 64, raised WS\* by 1, and the existing effect-row delete control restored the baseline.
- **Cleanup:** Delete only the created Armatrutz ActiveEffect and restore target
  selection.
- **Result / unverified boundary:** Passed. The UI test intentionally verifies the base effect; the two-QS materialization rate is covered by the focused unit test.

### RV-02 — Damage and removal use the prepared value

- **Trace:** Tasks 4–5.
- **Status:** passed
- **Fixture/setup:** RV-01 target plus a deterministic damage action crossing
  its baseline/modified WS\* threshold.
- **Visible player path:** Resolve the existing damage flow while Armatrutz is
  active, remove its effect through the existing effect control, then resolve
  the same deterministic threshold check.
- **Expected visible result:** The protected target receives fewer/no wounds at
  the modified threshold; removal restores baseline damage behavior.
- **Visual assertion:** Not applicable; existing damage/effect UI only.
- **State corroboration:** Inspect wound delta, effect removal, and restored
  prepared WS\*.
- **`page.evaluate` use:** Setup, inspection, and cleanup only.
- **Console/page errors:** No application errors observed; see RV-01 for the
  runner-only Node environment warning.
- **Evidence:** The focused E2E created the same semantic ActiveEffect in the
  running world, passed damage equal to prepared WS* to the shared
  `_applyDamageDirectly` resolver (no wound), deleted only that effect, then
  passed the unchanged damage again (one wound at restored WS*).
- **Cleanup:** Restore wounds and remove only case-created effects/chat data.
- **Result / unverified boundary:** Passed. The deterministic resolver call is
  a runtime integration assertion; the cast and effect deletion themselves are
  covered through the rendered UI in RV-01.

## Teardown record

- **Created IDs removed:** Created Armatrutz effects were removed by the test
  teardown; the second case removes its own effect before asserting the restored threshold.
- **Settings, targets, documents, chat, map objects, and effects restored:** Actor snapshots, target-selection and LEP settings, chat, and deterministic-die override are restored after each case.
- **Termination/failure cleanup verified:** The initial failed E2E run also completed teardown; the corrected rerun passed both cases.

## Final assessment

- **Passed cases:** RV-01, RV-02.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** Node reported that `NO_COLOR`
  is ignored while `FORCE_COLOR` is set; this is runner environment noise, not a
  page or system error.
- **Runtime validation conclusion:** Passed. Armatrutz's semantic RS effect
  changes prepared protection and the shared wound threshold for its lifetime,
  without mutating worn armor.
