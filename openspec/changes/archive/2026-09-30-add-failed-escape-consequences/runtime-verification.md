# Runtime Verification: add-failed-escape-consequences

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** worktree based on `db0a2f49`

## Applicability

Dornenfessel changes a persistent Active Effect's target-controlled escape flow
and delegates damage to the shared wound resolver. Runtime verification must
therefore prove the visible countercheck branches as well as their document and
damage consequences.

## Traceability

| Case  | Requirement scenario / task                     | Player-visible behavior                                                  |
| ----- | ----------------------------------------------- | ------------------------------------------------------------------------ |
| RV-01 | Dornenfessel damages a failed escape; Tasks 3–4 | A failed countercheck inflicts damage and the restraint remains visible. |
| RV-02 | Tasks 4–5                                       | A successful countercheck removes the restraint without damage.          |

## Preconditions and baseline

- **World / user / scene:** Local `ilaris-e2e-world-v14363-r1`; active GM owns
  caster `HatAlles` and target `Testlauf-Held`.
- **Actors, items, packs, and settings:** Fesselranken from
  `Ilaris.zauberspruche-und-rituale`; target selection enabled only for the
  case; standard non-LEP wound handling.
- **Baseline IDs/state to restore:** Record the copied spell Item, created
  ActiveEffect, target wounds, chat messages, target-selection setting, and
  deterministic die override. Delete only created IDs and restore snapshots.
- **Restart action:** `PackAndRestart`, because the spell's compendium `_source/`
  changes.
- **Foundry v14 API / wiki references consulted:** ActiveEffect and Actor
  embedded-document deletion APIs, Roll evaluation, and the Foundry Active
  Effects guidance.

## UI acceptance contract

Not applicable. This extends the existing cast, effect-row, and countercheck
controls without adding or reordering a rendered surface.

## Cases

### RV-01 — Failed Dornenfessel escape deals damage once

- **Trace:** `Dornenfessel damages a failed escape`; Tasks 3–4.
- **Status:** passed
- **Fixture/setup:** Caster has a case-local copied Fesselranken; target has
  recorded wounds and no case-created effect.
- **Visible player path:** Select Dornenfessel in the spell dialog, cast it at
  the target, select GE/KK through the existing escape control, and resolve the
  countercheck as a failure.
- **Expected visible result:** The effect remains in the target's Effects tab;
  a normal damage result is recorded exactly once.
- **Visual assertion:** Not applicable; no new control or layout is introduced.
- **State corroboration:** Inspect the effect's `failureDamage`, wound delta,
  and resolved attempt status.
- **`page.evaluate` use:** Fixture setup, deterministic dice, inspection, and
  cleanup only; the cast, selection, and roll actions use rendered controls.
- **Console/page errors:** No unexpected browser errors. The suite records and
  excludes only the known `Nicht genug Ressourcen!` fixture notification.
- **Evidence:** Focused E2E-045 passed with deterministic rolls; the target's
  wound count increased by exactly two and the created effect remained with
  attempt state `resolved`.
- **Cleanup:** Delete only the copied Item and created ActiveEffect; restore all
  changed state.
- **Result / unverified boundary:** Passed. The exact visible chat wording is
  owned by the pre-existing shared damage path and is not re-specified here.

### RV-02 — Successful escape retains legacy removal behavior

- **Trace:** Tasks 4–5.
- **Status:** passed
- **Fixture/setup:** Same case-local Dornenfessel effect with baseline wounds.
- **Visible player path:** Use the existing Befreiungsprobe and Gegenprobe
  controls with a successful target countercheck.
- **Expected visible result:** The restraint disappears and no damage result is
  recorded.
- **Visual assertion:** Not applicable; existing controls only.
- **State corroboration:** Inspect effect deletion and unchanged wounds.
- **`page.evaluate` use:** Fixture setup, deterministic dice, inspection, and
  cleanup only.
- **Console/page errors:** No unexpected browser errors; see RV-01 for the
  known fixture notification disposition.
- **Evidence:** Focused E2E-045 passed with deterministic rolls; the effect was
  deleted and the target's wound count remained unchanged.
- **Cleanup:** Restore the same scoped state as RV-01.
- **Result / unverified boundary:** Passed.

## Teardown record

- **Created IDs removed:** Case-local copied Items and ActiveEffects were removed.
- **Settings, targets, documents, chat, map objects, and effects restored:** Target
  wounds, caster AsP\*, target-selection setting, chat, open applications, and
  deterministic dice overrides were restored.
- **Termination/failure cleanup verified:** Passed; the suite awaits session closure.

## Final assessment

- **Passed cases:** RV-01, RV-02.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** None. The known resource
  notification from the shared fixture is not a page exception and is filtered
  explicitly by the case.
- **Runtime validation conclusion:** Passed. The standard Fesselranken path and
  both Dornenfessel escape branches pass in E2E-045.
