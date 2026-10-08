# Runtime Verification: author-creature-summon-spell-sources

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** uncommitted change in the current checkout

## Applicability

The change adds compendium Item data that enables a player-visible summon dialog and creates a Scene token. The packed source and cast path require runtime verification.

## Traceability

| Case  | Requirement scenario / task                                         | Player-visible behavior                                                          |
| ----- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| RV-01 | Packed elemental spell summons a selected Actor; tasks 3.3, 4.1–4.2 | GM casts _Herbeirufung des Feuers_, chooses a Fire elemental, and sees its token |

## Preconditions and baseline

- **World / user / scene:** dedicated `ilaris-e2e-world-v14363-r1`; GM; active grid Scene. `Status` reported Foundry ready before source changes and immediately before the full E2E run.
- **Actors, items, packs, and settings:** published world baseline, configured `Ilaris.kreaturen` and `Ilaris.zauberspruche-und-rituale` packs, test caster Actor and Token, `Feuerdschinn` creature Actor.
- **Baseline IDs/state to restore:** the E2E fixture snapshots the canonical caster Actor, configured creature-pack setting, dice source, and pre-test Scene/Actor IDs. The case captures its new caster/spell/summon IDs; shared fixture cleanup restores the canonical Actor and chat baseline.
- **Restart action:** `PackAndRestart` after `_source/` editing; `Status` again immediately before E2E.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [community API wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

Not applicable: the change reuses the existing summon dialog without changing its rendering, control order, theme, or layout. The test still uses and asserts the visible type and Actor selectors.

## Cases

### RV-01 — Cast packed Herbeirufung des Feuers

- **Trace:** Packed elemental spell summons a selected Actor; tasks 3.3, 4.1–4.2.
- **Status:** pass
- **Fixture/setup:** dedicated GM, active grid Scene, a test caster with access to the packed spell, baseline settings and document IDs captured.
- **Visible player path:** open the caster's spell action, open the cast dialog, choose `elementar`, choose `Feuerdschinn`, then cast through the visible control.
- **Expected visible result:** cast output and a `Feuerdschinn` token on the Scene.
- **Visual assertion:** existing type and Actor selectors were visible and usable, with _Feuerdschinn_ selected. Screenshots were captured in `test-results/e2e-035-creature-summoning-792ca-s-the-selected-Feuerdschinn-chromium/herbeirufung-feuer-picker.png` and `herbeirufung-feuer-summoned.png` during the targeted run; the case has no new layout contract.
- **State corroboration:** packed Item contains the authored profile; created TokenDocument is unlinked and carries summon provenance for the chosen Actor.
- **`page.evaluate` use:** fixture creation and caster-token control; deterministic dice setup; packed Item, chat, TokenDocument, and known-warning DOM inspection; exact-ID cleanup. The cast itself and creature choices use visible controls.
- **Console/page errors:** no page errors or unexpected console diagnostics. The test accepts only the canonical `HatAlles` fixture warning `Waffeneigenschaft "Test" not found - skipping` from `waffe.js` and Chromium's `The specified value "false" cannot be parsed, or is out of range.` during existing maneuver input rendering; the latter is accepted only while all live invalid numeric inputs are the known `item.manoever..inputValue.value` fields. A diagnostic run observed 18 such rerender warnings and two weapon warnings. Every other warning/error still fails.
- **Evidence:** `npm run test:e2e -- e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` passed 5/5 cases after `PackAndRestart` and `Status`. The new case independently passed 1/1 in a targeted run.
- **Cleanup:** captured caster, summoned token, embedded spell, and imported Actor IDs are deleted by ID; setting, dice source, Actor baseline, and chat are restored by the shared fixture. The complete group passed after prior failed diagnostic runs, confirming the baseline remained usable.
- **Result / unverified boundary:** pass for base summon creation. The player chooses the correct element; element match, material, binding, readiness, and tiered costs remain manual boundaries.

## Teardown record

- **Created IDs removed:** test-owned caster and summoned TokenDocument IDs, copied spell Item ID, and any summon-imported Actor ID are captured and removed by ID in the case's `finally`/`afterEach` cleanup.
- **Settings, targets, documents, chat, map objects, and effects restored:** creature-pack setting, canonical caster snapshot, dice source, and chat baseline restored by shared E2E cleanup; published baseline asserted after each case.
- **Termination/failure cleanup verified:** ordinary failure cleanup was exercised by the earlier failed test runs; the later targeted and full runs passed baseline preconditions. Process termination recovery was not separately exercised.

## Final assessment

- **Passed cases:** RV-01 and all five E2E-035 cases.
- **Failed / blocked / not-run cases:** none after the final run.
- **Unexpected console diagnostics and disposition:** none; the two exact, pre-existing diagnostic classes above were investigated and narrowly accepted.
- **Runtime validation conclusion:** the reviewed source-data profiles are packed and the representative elemental summon works through the visible player path. The source-only manual boundaries remain as specified.
