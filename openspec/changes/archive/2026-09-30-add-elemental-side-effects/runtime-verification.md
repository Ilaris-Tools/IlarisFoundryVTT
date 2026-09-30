# Runtime Verification: add-elemental-side-effects

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree

## Applicability

The change affects Foundry settings, spell authoring, target-owned rolls,
Active Effects, chat outcomes, and compendium data. Runtime verification is
required after implementation and `PackAndRestart`.

## Traceability

| Case  | Requirement scenario / task                           | Player-visible behavior                                                                                        |
| ----- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| RV-01 | Damage-triggered difficulty; below-threshold scenario | A damaging spell produces a wound-scaled owner prompt; the below-threshold boundary is verified by unit tests. |
| RV-02 | Explicit Pre-Effect id; several ids                   | Aeolitus and Sturm use one owner check and apply the authored outcomes once.                                   |
| RV-03 | Default attributes; source check precedence           | GM attribute setting is respected for damage; source check is respected without damage.                        |
| RV-04 | Elemental defaults and timed outcomes                 | Nachbrennen, Erfrieren, Fesseln, and Zurückstoßen show the expected effect or GM notice and cleanup.           |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`; `e2e-gm`, `e2e-player`, active baseline scene.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, `Testlauf-Npc`; packed _Ignifaxius Flammenstrahl_ and _Aeolitus Windgebraus_ in `Ilaris.zauberspruche-und-rituale`; `damageTypes` and target-selection settings snapshotted by the fixtures.
- **Baseline IDs/state to restore:** E2E-027 records its imported Item ID; E2E-038 records every created Token ID; E2E-043 records both Token IDs, temporary Combat ID, prior active Combat IDs, pause state, caster snapshot, settings, targets, and chat. Synthetic Token Actors isolate wounds/effects from the world Actors.
- **Restart action:** `PackAndRestart` after authored `_source/` changes, then `Restart` after later code edits; `Status` confirmed readiness immediately before each E2E run. The packed Aeolitus IDs were read back in E2E-038.
- **Foundry v14 API / wiki references consulted:** Official `Actor`, `ActiveEffect`, `HookEvents`, and `foundry.utils.randomID` API; community wiki has no applicable v14 duration/status helper, so reuse the system's condition-source helper.

## UI acceptance contract

- **Affected surface(s):** Damage-type settings dialog; spell Pre-Effect card on ordinary spell and spell modification sheets.
- **Required order / placement:** Damage-type Prüfattribut follows Elementarer Nebeneffekt in Verhalten; Elementare Nebeneffekte precedes Widerstands-Probe within the Pre-Effect card.
- **Must remain visible / unchanged:** Existing behavior checkboxes, resistance controls, sheet tabs, and spell-modification ordering.
- **Shared vs. concrete ownership:** Shared Pre-Effect partial supplies controls; each concrete sheet retains its existing tab/part order.
- **Theme scope:** The configured E2E world uses the dark theme; no theme-sensitive CSS changed. The existing E2E-027 theme regression remains intact.
- **Visual reference:** Existing settings dialog and Pre-Effect card, plus the written contract in `design.md`.

## Cases

### RV-01 — Damage threshold and scaled owner check

- **Trace:** Damage-triggered difficulty; below-threshold scenario.
- **Status:** `pass`
- **Fixture/setup:** E2E-043 creates an unlinked target Token, selects it, and sets deterministic cast/check dice. Its pre-attack wound count is recorded.
- **Visible player path:** Open _Ignifaxius_ on `HatAlles`, cast, decline ballistic defense, open the target's elemental resistance prompt, and roll.
- **Expected visible result:** The prompt uses KO and `20 + 4 * (newly inflicted wounds - 2)`, excluding pre-existing wounds. A one-wound attack produces no prompt, verified for all six IDs in unit tests.
- **Visual assertion:** Countercheck and chat controls remain visible; `test-results/e2e-043-nachbrennen-pending.png` was inspected with the unobstructed chat. The Editor UI contract is checked separately in RV-03.
- **State corroboration:** E2E reads the synthetic Actor's before/after wounds and prompt payload; unit tests cover zero/one/two/three/four inflicted wounds and the LeP-mode wound-equivalent threshold.
- **`page.evaluate` use:** Deterministic dice, fixture setup, state inspection, and cleanup only; casting and countercheck remain visible UI actions.
- **Console/page errors:** No unexpected browser console or page errors in the final E2E run.
- **Evidence:** E2E-043 (5/5 final run); `scripts/effects/_spec/elemental-side-effects.spec.js`; `scripts/combat/_spec/shared_dialog_helpers.test.js`.
- **Cleanup:** Remove the recorded Token and Combat IDs; restore caster snapshot, settings, targets, chat, prior active Combats, and pause state. E2E-043 asserts those IDs are absent and the world target Actor's ActiveEffect IDs equal its pre-test snapshot.
- **Result / unverified boundary:** The exact one-wound boundary is unit-tested, not repeated by a separate live one-wound cast.

### RV-02 — Authored no-damage outcomes

- **Trace:** Explicit Pre-Effect id; several side effects scenario.
- **Status:** `pass`
- **Fixture/setup:** Read the packed _Aeolitus_ base and _Sturm_ forms; create exact-ID synthetic target Tokens, including one owned by `e2e-player`.
- **Visible player path:** The target owner opens the KK-16 chat prompt and rolls. The GM test repeats base and _Sturm_ against separate synthetic targets.
- **Expected visible result:** Each form creates exactly one prompt. Failed base adds one _Position4_ source; _Sturm_ additionally creates one four-step GM movement notice. A successful check applies neither, verified by unit tests.
- **Visual assertion:** `test-results/e2e-038-aeolitus-player-countercheck.png` was inspected; Pre-Effect authoring order is checked in RV-03.
- **State corroboration:** E2E asserts the serialized stable IDs, KK-16, exactly one elemental _Position4_ source per target, and one _Sturm_ notice. The player-owned synthetic Actor receives the condition after the player's roll.
- **`page.evaluate` use:** The post-success `applyPreEffects` entry point simulates the cast trigger as a fixture boundary; the central owner countercheck and its visible result use Playwright controls. The real packed spell data is read, not replaced by a hand-built effect.
- **Console/page errors:** No unexpected browser console or page errors in the final focused run.
- **Evidence:** E2E-038 focused Aeolitus pair (2/2 final run); `scripts/effects/pre-effects/_spec/resist-handler.spec.js`.
- **Cleanup:** Delete each recorded Token ID in `finally`; close player applications/context and clear this suite's chat. The existing flagged-document sweep handles interrupted prior runs.
- **Result / unverified boundary:** The full Aeolitus zone-placement/cast UI is not repeated here; this case verifies the packed post-cast Pre-Effect and owner-resistance boundary.

### RV-03 — Check-selection precedence and settings UI

- **Trace:** Default attributes; explicit no-damage countercheck precedence.
- **Status:** `pass`
- **Fixture/setup:** E2E-031 snapshots `damageTypes`; E2E-027 records an imported spell Item ID; E2E-043 temporarily maps FEUER to `erfrieren` with the non-default GE check attribute.
- **Visible player path:** In the GM damage-type dialog, edit and persist the side-effect attribute; in the spell Pre-Effect card, select two IDs and reopen the item; cast _Ignifaxius_ and open the target check.
- **Expected visible result:** The damage prompt uses configured GE despite Erfrieren's KO default. The no-damage packed Aeolitus prompt uses its source-defined KK-16 instead of any damage-type attribute.
- **Visual assertion:** E2E-031 asserts DOM order and persistence; `test-results/elemental-damage-type-attribute.png` shows Prüfattribut immediately after Elementarer Nebeneffekt. E2E-027 asserts the Pre-Effect section precedes Widerstands-Probe, persists both IDs, and captures `test-results/elemental-pre-effect-editor.png`. Both dark-theme screenshots were inspected: no clipping or duplicate section.
- **State corroboration:** Reopened setting retains GE; reopened spell Item retains `elementalSideEffectIds`; check payloads contain the selected attributes and IDs.
- **`page.evaluate` use:** Import/snapshot/inspect/restore fixtures and deterministic dice; editing, casting, and countercheck opening use visible controls. The Aeolitus post-cast fixture exception is recorded under RV-02.
- **Console/page errors:** No unexpected browser console or page errors in focused E2E-027/E2E-031/E2E-038/E2E-043 runs.
- **Evidence:** Focused E2E-027/E2E-031/E2E-038 set (4/4); E2E-043 (5/5); `scripts/effects/_spec/elemental-side-effects.spec.js` covers source Fertigkeit/Talent and fallback precedence.
- **Cleanup:** Restore exact settings snapshots; delete only the recorded imported Item and synthetic Tokens.
- **Result / unverified boundary:** Live no-damage Fertigkeit/Talent selection is unit-tested rather than repeated through a second spell; Aeolitus provides the live source-Attribut case.

### RV-04 — Outcome lifecycle

- **Trace:** Elemental defaults retain rule boundaries; persistent-result tasks.
- **Status:** `pass`
- **Fixture/setup:** E2E-043 records synthetic Actor health/exhaustion, Token coordinates, pause state, and active Combats; it creates a two-combatant Combat for owner-phase timing.
- **Visible player path:** Cast _Ignifaxius_, decline defense, take the elemental check, and advance four target initiative phases with combat controls. Existing effect-row deletion extinguishes another Nachbrennen instance.
- **Expected visible result:** Nachbrennen resolves its delayed wound once; Erfrieren adds one Erschöpfung; Fesseln expires after four owner phases; Zurückstoßen shows a GM-only four-step notice without moving the Token.
- **Visual assertion:** Inspected `test-results/e2e-043-nachbrennen-pending.png` and `test-results/e2e-043-zurueckstossen-outcome.png`; the latter shows a GM-addressed notice in an unobstructed chat. The marker's duration is corroborated by Actor state rather than a screenshot.
- **State corroboration:** E2E asserts exact pending/expired effect and exhaustion values, one delayed wound, four-phase marker countdown, and unchanged Token coordinates; unit tests cover Ertränken's two-phase marker and Niederschmettern's existing prone condition.
- **`page.evaluate` use:** Deterministic dice, Combat fixture setup, state inspection, and cleanup only. Cast/check/turn advance/row deletion use visible controls.
- **Console/page errors:** No unexpected browser console or page errors in the final E2E run.
- **Evidence:** E2E-043 (5/5 final run); focused E2E-038 (2/2); `scripts/effects/_spec/elemental-side-effects.spec.js`.
- **Cleanup:** Delete recorded Combat/Token IDs and restore settings, caster snapshot, targets, chat, prior active Combats, and pause state; the test asserts no temporary document remains and no world target effect ID changed.
- **Result / unverified boundary:** Automated combat-action denial and Token relocation are intentionally outside scope; markers and GM notices carry those rules.

## Teardown record

- **Created IDs removed:** Imported E2E-027 Item ID; E2E-038 synthetic Token IDs; E2E-043 target/companion Token IDs and temporary Combat ID. IDs are held by each test fixture and deleted by exact ID.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-031 and E2E-043 restore snapshotted settings; E2E-043 restores caster Actor defaults, targets, chat, prior active Combats, and pause state. Synthetic Token deletion removes their isolated effects/wounds, and afterEach asserts exact Token/Combat absence plus unchanged world target ActiveEffect IDs. E2E-038 closes the player context and removes its Token IDs. The suites retain their flagged stale-fixture sweeps for interrupted earlier runs.
- **Termination/failure cleanup verified:** Teardown runs in `afterEach` or `finally` on pass/fail; the final focused suites passed with diagnostic assertions after cleanup.

## Manual confirmation

| Tester | Verified behavior | Result | Remaining automated or unverified boundary |
| ------ | ----------------- | ------ | ------------------------------------------ |

## Final assessment

- **Passed cases:** RV-01 through RV-04.
- **Failed / blocked / not-run cases:** None. Explicit boundaries are stated per case.
- **Unexpected console diagnostics and disposition:** None in final browser runs. During triage, Foundry's target-arrow animation threw after a selected Token was deleted; teardown now releases targets before deletion. Combat tracker selection also varied with the baseline world's other encounters; E2E-043 now selects by rendered target name and cycles only when needed. The runner's `NO_COLOR`/`FORCE_COLOR` warning is not a browser diagnostic.
- **Runtime validation conclusion:** The configured six-ID dispatch, authored no-damage Pre-Effects, target-owned check path, timed representative outcomes, settings persistence, and GM-only movement notice are verified in Foundry. `npm test`: 954/954; `npm run lint`, `git diff --check`, and `openspec validate add-elemental-side-effects --strict`: pass. Final focused E2E runs: E2E-027/E2E-031/E2E-038 4/4, E2E-038 2/2 after cleanup change, E2E-038/E2E-043 7/7 after runtime-code corrections, and complete E2E-043 5/5 with exact teardown assertions.
