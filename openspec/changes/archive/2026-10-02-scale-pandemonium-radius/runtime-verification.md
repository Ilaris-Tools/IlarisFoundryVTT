# Runtime Verification: scale-pandemonium-radius

**Scope:** runtime-relevant (compendium Item and resulting Zone geometry)
**Status:** complete for the planned regression; radius placement remains unverified in Foundry
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree with `system.zone.scaling.distancePerQs: 4`

## Applicability

The packed _Pandämonium_ Item changes the geometry used for a persistent Region. The change does not alter a rendered UI surface or its ordering.

## Traceability

| Case          | Requirement scenario / task                                                    | Observation                                                                       |
| ------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| RV-01         | Existing passive Zone, _Unheilig_ exclusion, and movement resistance; task 4.1 | E2E-041 checks the Region-owned DOT and movement marker against the packed spell. |
| Unit evidence | Radius scales with Mächtige Magie; tasks 3.1–3.2                               | Real profile normalization and materialization yield 2/6/10 Schritt at QS 0/1/2.  |

## Preconditions and baseline

- **World / user / scene:** baseline E2E world, GM login, active scene supplied by the shared Foundry fixture.
- **Actors, items, packs, and settings:** `HatAlles`, `Testlauf-Held`, `Testlauf-Npc`; `Ilaris.zauberspruche-und-rituale` pack. No setting change was required.
- **Baseline IDs/state to restore:** E2E-041 removes its `e2ePandemoniumZone` flagged Regions, Tokens, Items, and Active Effects and clears test chat before and after the case. It does not print generated document IDs.
- **Restart action:** `PackAndRestart` rebuilt all 15 packs, including `zauberspruche-und-rituale`; `Status` then reported Foundry ready on port 30000.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Scene and `createEmbeddedDocuments`](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [`foundry.utils.deepClone`](https://foundryvtt.com/api/v14/functions/foundry.utils.deepClone.html), and the [community API guidance](https://foundryvtt.wiki/en/development/api). No Hook signature or helper changes were made.

## UI acceptance contract

Not applicable; no rendered UI changed.

## Cases

### RV-01 — Existing Pandämonium Zone flow

- **Trace:** passive Zone and GE-16 movement requirements; task 4.1.
- **Status:** pass.
- **Fixture/setup:** E2E-041 loads the packed spell, creates normal and _Unheilig_ occupants, and tracks its temporary documents with the `e2ePandemoniumZone` flag.
- **Visible player path:** none in this regression case. It invokes `createPersistentZone` and `resolveZoneMovementResistance` inside `page.evaluate`.
- **Expected visible result:** the test asserts one movement notice in chat, alongside the Region-owned DOT, _Unheilig_ exclusion, source-linked marker, unchanged token position, and effect removal after Region deletion.
- **Visual assertion:** not applicable to this source-only change; no screenshot was captured.
- **State corroboration:** DOT is `2W6` `PROFAN` with infinite timing; marker carries the Region ID, spell UUID, and movement origin; no DOT or marker remains after Region deletion.
- **`page.evaluate` use:** central Zone creation and movement resolution are inside `page.evaluate` in the existing test. This limits the result to a runtime regression of Zone internals, not visible spell placement.
- **Console/page errors:** the test collected `pageerror` and console errors and asserted an empty diagnostics list. Playwright emitted only a `NO_COLOR`/`FORCE_COLOR` worker warning; no browser diagnostic was reported.
- **Evidence:** `npm run test:e2e -- e2e/cases/e2e-041-pandemonium-zone/e2e-041-pandemonium-zone.spec.ts` — 1 passed (32.9s). The focused unit test and full `npm test -- --runInBand` passed; the full suite had 78 suites and 972 tests.
- **Cleanup:** E2E-041 removes flagged Regions, Tokens, Items, Active Effects, and chat in `afterEach`.
- **Result / unverified boundary:** the packed Zone behavior passed. E2E-041 uses QS 0 and does not measure the placed Region radius. Radius 2/6/10 is established by the real geometry functions in unit coverage, not by a Foundry placement observation. An existing E2E-038 case exercises visible generic Zone placement, but it was not rerun for this source-data change.

## Teardown record

- **Created IDs removed:** generated IDs are not logged by E2E-041; its flagged-document cleanup completed without error.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-041 changes no settings or targets; its tracked documents and chat were cleaned by the case.
- **Termination/failure cleanup verified:** `afterEach` completed in the passing run. Abrupt termination was not exercised.

## Final assessment

- **Passed cases:** RV-01; unit radius assertions at QS 0/1/2.
- **Failed / blocked / not-run cases:** none of the planned cases; visible Pandämonium placement and runtime radius measurement were outside the planned E2E evidence.
- **Unexpected console diagnostics and disposition:** none from the Foundry browser.
- **Runtime validation conclusion:** the planned existing Zone regression passed against the repacked world. The new radius values have unit-level, source-backed evidence; there is no direct Foundry Region-radius observation for QS 1 or 2.
