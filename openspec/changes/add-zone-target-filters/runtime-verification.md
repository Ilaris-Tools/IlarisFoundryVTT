# Runtime Verification: add-zone-target-filters

**Scope:** `runtime-relevant`
**Status:** `complete`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** worktree during `add-zone-target-filters`

## Applicability

The change adds source-pack zone profiles and changes the eligibility boundary
that creates persistent Region-owned Active Effects and movement prompts.

## Traceability

| Case  | Requirement scenario / task               | Player-visible behavior                                                                                                             |
| ----- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Pandämonium excludes Unheilig; tasks 9–11 | Only the normal occupant receives the passive zone effect.                                                                          |
| RV-02 | Schutzkreis type filter; tasks 9–12       | The matching creature and a Held Actor matching `humanoid` receive the visible Schutzkreis marker; a nonmatching creature does not. |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`, GM user, isolated E2E Scene fixtures.
- **Actors, items, packs, and settings:** Pandämonium and Schutzkreis sources from the repacked spell compendium; target-selection system enabled by the scenario fixture.
- **Baseline IDs/state to restore:** Every temporary Actor, Token, Region, Active Effect, embedded Item, chat message, and setting created by the E2E case.
- **Restart action:** `PackAndRestart`, because spell compendium `_source` data changed.
- **Foundry v14 API / wiki references consulted:** RegionDocument `tokens`; TokenDocument containment through `testInsideRegion`; Actor embedded Items. No applicable reusable normalization helper was found in the community wiki.

## UI acceptance contract

Not applicable. This change adds no new rendered control or layout; it verifies existing zone placement and Active Effect visibility.

## Cases

### RV-01 — Pandämonium excludes Unheilig

- **Trace:** Pandämonium scenario; tasks 9–11.
- **Status:** `pass`
- **Fixture/setup:** Create a normal target and an otherwise equal target containing the temporary embedded Item `Unheilig` inside the same placed zone.
- **Visible player path:** The existing E2E case constructs an isolated Region through the production zone lifecycle, then inspects its resulting effect documents. This is a low-level exception: the two-target fixture is not practical through the existing spell-dialog baseline without modifying world actors.
- **Expected visible result:** The normal target receives the Pandämonium Active Effect; the Unheilig target does not.
- **Visual assertion:** Not applicable; the change adds no UI surface and this isolated lifecycle case does not open a sheet or dialog.
- **State corroboration:** Inspect the created Region membership and both Actors' Active Effects.
- **`page.evaluate` use:** Fixture setup, production Region creation, inspection, and cleanup; the existing E2E-041 pattern deliberately exercises the lifecycle boundary directly.
- **Console/page errors:** None.
- **Evidence:** `npm run test:e2e -- e2e-041-pandemonium-zone` — 1 passed.
- **Cleanup:** Remove only scenario-created documents and restore target state.
- **Result / unverified boundary:** Pass. The player-dialog placement control itself is covered by the established general zone E2E cases, not repeated here.

### RV-02 — Schutzkreis filters type and Held Actors

- **Trace:** Schutzkreis and Held scenarios; tasks 9–12.
- **Status:** `pass`
- **Fixture/setup:** Place a matching daemon, a nonmatching creature, and a Held Actor inside the authored/fixture protection circle configured for `humanoid`.
- **Visible player path:** The isolated E2E case creates the authored source profile through the production zone lifecycle. This low-level exception keeps the temporary daimonid, daemon, and Held fixtures out of the persistent baseline world.
- **Expected visible result:** Matching type and Held Actor display the Schutzkreis marker; the nonmatching creature does not.
- **Visual assertion:** Not applicable; the change adds no UI surface and this isolated lifecycle case does not open a sheet or dialog.
- **State corroboration:** Inspect Region membership and exact source-owned effects.
- **`page.evaluate` use:** Fixture setup, production Region creation, inspection, and cleanup. It is limited to the lifecycle boundary needed for the temporary actors.
- **Console/page errors:** None.
- **Evidence:** `npm run test:e2e -- e2e-047-zone-target-filters` — 1 passed.
- **Cleanup:** Remove only scenario-created documents and restore target state.
- **Result / unverified boundary:** Pass. The real dialog's generic placement flow remains covered by E2E-038.

## Teardown record

- **Created IDs removed:** Temporary Regions, Tokens, embedded Item, and Actors are deleted through flag-scoped teardown.
- **Settings, targets, documents, chat, map objects, and effects restored:** Yes; both scenarios clear their own chat messages and source-owned Region effects.
- **Termination/failure cleanup verified:** Yes; before-each cleanup repeats the flag-scoped removal.

## Final assessment

- **Passed cases:** RV-01, RV-02.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** No page errors or console errors.
- **Runtime validation conclusion:** The source filters and lifecycle boundary work for the reviewed item and type cases; region geometry and movement behavior remain unchanged by design.
