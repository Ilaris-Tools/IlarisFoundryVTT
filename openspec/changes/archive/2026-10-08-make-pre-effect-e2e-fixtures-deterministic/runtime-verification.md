# Runtime Verification: make-pre-effect-e2e-fixtures-deterministic

- **Scope:** runtime-relevant E2E contract
- **Status:** complete
- **World:** `ilaris-e2e-world-v14363-r1`
- **Server:** `http://127.0.0.1:30000`
- **Source revision:** `ab07c87a` plus this change and unrelated concurrent working-tree edits

## Applicability

This change makes existing player-visible casting and Item-sheet assertions execute with deterministic prerequisites. It changes tests only, but the required evidence is a real Foundry session, including restoration of temporary data.

## Traceability

| Case  | Requirement scenario               | Observable result                                                                           |
| ----- | ---------------------------------- | ------------------------------------------------------------------------------------------- |
| RV-01 | Tied automatic casting executes    | Spell dialog opens without a skill-choice control.                                          |
| RV-02 | Compatible profane talent persists | Compatible talent is available, saves, and remains selected after reopening the Item sheet. |
| RV-03 | Cases are isolated                 | Both cases pass alone, repeated, and in reverse order with the baseline restored.           |

## Preconditions and baseline

- **World / user:** dedicated `ilaris-e2e-world-v14363-r1`, GM `e2e-gm`.
- **Actors, Items, packs, settings:** `HatAlles`, owned `Ignifaxius`, imported `Ignifaxius Flammenstrahl`. The live world configures `Ilaris.fertigkeiten-und-talente` in both `fertigkeitenPacks` and `talentePacks`; its index contains `Athletik` (`fertigkeit`, ID `xfUrXqG2lKvV7p14`) and `Akrobatik` (`talent`, ID `qhcwRn5ihMPTmTBO`, linked to `Athletik`).
- **Baseline state:** `e2e/shared/baseline.ts` is asserted before snapshots; `e2e/shared/fixtures/foundry.ts` captures and restores Actor system and embedded Item sources. Imported world Item IDs are removed by the case cleanup.
- **Lifecycle:** `Status`, `Restart`, and subsequent `Status` reported ready at `http://127.0.0.1:30000`.
- **API references:** [Actor v14](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item v14](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [deepClone v14](https://foundryvtt.com/api/v14/functions/foundry.utils.deepClone.html), and [community API guide](https://foundryvtt.wiki/en/development/api). Actor `update`, `createEmbeddedDocuments`, `updateEmbeddedDocuments`, and `deleteEmbeddedDocuments` are documented. The shared fixture already uses the Document APIs and Foundry comparison utilities.

## UI acceptance contract

No production UI is changed. The existing E2E cases assert the spell dialog and Item-sheet controls; visual ordering and theme review are not applicable to this test-only change.

## Cases

### RV-01 — Tied automatic casting

- **Trace:** `e2e-testing` tied automatic casting; tasks 2.1, 3.1, 3.3.
- **Status:** pass.
- **Fixture/setup:** Establish and assert two equal-best supernatural skills on `HatAlles` using test-owned Actor/Item updates.
- **Visible path:** Open `HatAlles`, open the spell dialog for `Ignifaxius`.
- **Expected result:** No skill-choice control; cast action remains available.
- **State corroboration:** Read prepared skill values and configured spell skill names.
- **`page.evaluate` use:** Fixture setup and state inspection only.
- **Evidence / cleanup / boundary:** The isolated tied-casting test passed twice, first before E2E-027 and then after it. The test asserted both prepared skill PWs, the resolved cast skill, absence of the choice control, and availability of the cast action. Cleanup compared the restored spell and supernatural skill Item sources to the pretest snapshot. Earlier attempts collided with a parallel Playwright suite using the same GM account and world; they were discarded as environment failures. One collision briefly exposed three Active Effects on `HatAlles`; a read-only check after that suite found the baseline empty again before successful runs.

### RV-02 — Compatible profane talent persistence

- **Trace:** `e2e-testing` compatible profane talent persists; tasks 2.2, 3.2, 3.3.
- **Status:** pass.
- **Fixture/setup:** Assert configured profane skill/talent packs contain a compatible pair and import the test spell as a world Item.
- **Visible path:** Open the Item sheet, add resistance automation, choose skill and talent, close and reopen the sheet.
- **Expected result:** Matching options appear; the talent remains selected after reopening; supernatural options remain excluded.
- **State corroboration:** Inspect saved Item pre-effect configuration.
- **`page.evaluate` use:** Source fixture checks, import, inspection, and cleanup only.
- **Evidence / cleanup / boundary:** The skill-option and talent-persistence tests passed together twice. Each run asserted the configured compendium source, exact `Athletik` and `Akrobatik` options, persisted skill/talent values after reopening, and exclusion of supernatural skill entries. Teardown closed the Item sheet and deleted the test-imported world Item.

### RV-03 — Isolation and order independence

- **Trace:** `e2e-testing` cases are isolated; tasks 3.3 and 3.4.
- **Status:** pass.
- **Fixture/setup:** Published baseline checks before each test and shared restoration after each test.
- **Visible path:** Run E2E-026 and E2E-027 alone, twice, in reverse order, then the wider Pre-Effect slice.
- **Expected result:** Same visible assertions each time; no skipped required scenario.
- **State corroboration:** Baseline Actor system, embedded Item IDs and source, settings, and imported Item absence after each run.
- **Evidence / cleanup / boundary:** Separate runs in the order E2E-026 → E2E-027 → E2E-027 → E2E-026 all passed (one, two, two, one tests respectively). The subsequent wider slice ran E2E-025 through E2E-030, including the full E2E-026 and E2E-027 files: **24/24 passed**. Each case's baseline precondition and teardown completed without reported cleanup failure. No required case skipped.

## Teardown record

- **Actor and Items:** E2E-026 restored the Actor system and embedded Item IDs through the shared snapshot, then explicitly compared the changed spell and supernatural skill Item sources. E2E-027 deleted each imported Item by captured ID after closing its sheet.
- **Settings and transient state:** E2E-026 restored `useTargetSelection`, dice RNG, chat, test effects, and application windows. E2E-027 closed its Item sheet; both cases passed again after one another, with baseline assertions before each test.
- **Failure-path evidence:** Earlier environment collisions triggered cleanup errors when another test process destroyed the browser context. These were not product failures; the clean isolated runs completed teardown. Process termination itself was not simulated.

## Final assessment

- **Passed:** RV-01, RV-02, RV-03; isolated/repeated/reversed-order runs and the 24-case Pre-Effect slice.
- **Failed / blocked / not-run:** None in the final isolated validation. Earlier concurrent-session attempts were excluded as environment collisions, not counted as passing runs.
- **Unexpected console diagnostics:** None reported by the successful Playwright runs; E2E-027 also asserts an empty runtime diagnostic collection.
- **Conclusion:** The required scenarios execute and restore their fixtures deterministically in the dedicated world. No production behavior or compendium source data changed.
