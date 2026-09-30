# Runtime Verification: author-corpofrigo-pre-effect

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree

## Applicability

Corpofrigo is compendium content that drives target-owned Magieresistenz, a
prepared Active Effect and the Fertigkeit dialog. Runtime verification is
therefore required in addition to unit coverage.

## Traceability

| Case  | Requirement scenario / task                         | Player-visible behavior                                                                                      |
| ----- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| RV-01 | spell-pre-effect-data: MR-gated Corpofrigo; task 10 | The target rolls MR+W20; a failed cast makes no effect and a successful cast applies the eight-phase effect. |
| RV-02 | movement-aware-speed-modifiers; task 11             | Only a movement-labelled Athletik check receives Corpofrigo's −4 modifier.                                   |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`, `e2e-gm` and
  `e2e-player`, seeded E2E scene.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, packed
  `Ilaris.zauberspruche-und-rituale`, and temporary target selection enabled
  by the case.
- **Baseline IDs/state to restore:** temporary cast item, ActiveEffects, chat
  messages, settings and deterministic Dice override created by this case only.
- **Restart action:** `npm run start-foundry -- --world
ilaris-e2e-world-v14363-r1 --port 30000`; this runs `pack-all` and launches
  the dedicated world directly.
- **Foundry v14 API / wiki references consulted:** Actor prepared data and
  ActiveEffect document APIs; community ActiveEffect preparation guidance.

## UI acceptance contract

- **Affected surface(s):** supernatural casting dialog and Fertigkeit dialog.
- **Required order / placement:** existing dialog layout remains unchanged; the
  existing Situation selector includes `Bewegung (z. B. Laufen)`.
- **Must remain visible / unchanged:** cast target/MR prompt and ordinary
  combat flows.
- **Shared vs. concrete ownership:** the shared roll-situation registry
  supplies the option; the Fertigkeit dialog renders it.
- **Theme scope:** `not applicable`; no styling changed.

## Cases

### RV-01 — target-owned Magieresistenz controls Corpofrigo application

- **Trace:** spell-pre-effect-data MR scenario; task 10.
- **Status:** `passed`
- **Fixture/setup:** a temporary copy of the packed Corpofrigo item on
  `HatAlles`; target selection enabled; `Testlauf-Held` owned by `e2e-player`.
- **Visible player path:** GM selects the target and requests MR; the target
  owner rolls the W20; GM casts once against MR 99 and once against MR 0.
- **Expected and observed result:** the failed cast left the effect count
  unchanged. The successful cast created a target effect with eight remaining
  initiative phases and `{ operation: "multiply", target: "gs", value:
"0.5" }`.
- **Visual assertion:** the screenshot shows selected target, resolved
  `Magieresistenz: 0 + 10 = 10`, and the enabled casting summary:
  `test-results/e2e-050-corpofrigo-mr.png`.
- **State corroboration:** the test inspected the exact created ActiveEffect
  after the visible cast action.
- **`page.evaluate` use:** fixture setup, deterministic Dice, inspection and
  cleanup only; the target selection, MR request, target roll and cast use
  visible controls.
- **Console/page errors:** none collected by the passing E2E case.
- **Cleanup:** removes exact created item/effect IDs, restores target-selection
  setting, clears chat and removes the Dice override.

### RV-02 — movement context scopes the Athletik penalty

- **Trace:** movement-aware-speed-modifiers scenarios; task 11.
- **Status:** `passed`
- **Fixture/setup:** an exact temporary Corpofrigo-style ActiveEffect on
  `Testlauf-Held`.
- **Visible player path:** open Athletik's Fertigkeit dialog and choose
  `Bewegung (z. B. Laufen)`.
- **Expected and observed result:** the dialog displays `Ilaris: E2E
Corpofrigo: -4` for the movement-labelled Athletik roll. Unit coverage also
  proves that plain Athletik and a movement-labelled non-Athletik roll do not
  select it.
- **Visual assertion:** `test-results/e2e-050-corpofrigo-movement.png` shows
  the selected situation and −4 entry.
- **State corroboration:** the test inspected the rendered modifier row after
  the visible selection.
- **`page.evaluate` use:** fixture setup and cleanup only.
- **Console/page errors:** none collected by the passing E2E case.
- **Cleanup:** removes the exact temporary ActiveEffect and restores the
  target-selection setting.

## Teardown record

- **Created IDs removed:** temporary cast item and ActiveEffects.
- **Settings, targets, documents, chat, map objects, and effects restored:**
  target-selection setting, chat log and Dice override restored; no map object
  was created.
- **Termination/failure cleanup verified:** each test has `afterEach` cleanup
  for its exact created document IDs.

## Final assessment

- **Passed cases:** RV-01 and RV-02.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics and disposition:** the Node runner prints a
  `NO_COLOR`/`FORCE_COLOR` environment warning; it is not a browser error.
- **Runtime validation conclusion:** passed in the dedicated Foundry v14 E2E
  world.
