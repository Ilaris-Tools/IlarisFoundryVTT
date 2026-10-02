# Runtime Verification: author-clear-spell-clones

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree with the 16 reviewed `_source` Items authored and packed, before handoff commit.

## Applicability

The change adds compendium spell data that creates a sphere Token, a summoned creature Token, or a persistent suppression Region and Active Effect in Foundry. The existing shared runtime paths required live regression evidence after packing. Representative E2Es established those paths; source-level tests checked each of the 16 Items' exact payloads. Passing the reference E2Es alone does not establish that every clone is correctly authored.

## Traceability

| Case  | Requirement scenario / task                                                                                   | Player-visible behavior                                                                                    |
| ----- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| RV-01 | `spell-pre-effect-data`: elemental sphere profile and manual boundaries; tasks 2.1, 4.1                       | Sphere appears, detonates by owner action or its established expiry/loss triggers, and damage is reported. |
| RV-02 | `spell-pre-effect-data`: direct summon counterparts; tasks 2.2, 4.1                                           | Cast creates the creature Token and visible domination or expiry flow.                                     |
| RV-03 | `antimagic-spell-modification-source-data`: single-skill suppression and other-form isolation; tasks 2.3, 4.1 | Form selector shows the suppression option; a persistent Zone penalizes only matching rolls and cleans up. |

## Preconditions and baseline

- **World / user / scene:** canonical baseline world on port 30000; GM and the `e2e-player` account used by E2E-051; active test scene from the shared fixtures. Assert `assertE2EBaseline` before taking any mutable snapshot.
- **Actors, items, packs, and settings:** `HatAlles`, test target Actors, and `Ilaris.zauberspruche-und-rituale`. Record pack Item IDs, caster/target Actor IDs, scene ID, combat IDs, ownership, spell resource values, relevant pack settings, and chat baseline before mutation. Confirm the authored clone Items are discoverable in the packed compendium and have the source profiles tested by the data suite.
- **Baseline IDs/state to restore:** each case's fixture snapshots and exact created Actor, Item, Token, ActiveEffect, Region, Combat, and chat-message IDs; user targets, setting values, pause state, and dice override where applicable. Detect identifiable test-owned leftovers from an interrupted prior run before proceeding.
- **Restart action:** `npm run pack-all` completed (15 packs), then `node utils/foundry-lifecycle.mjs PackAndRestart` and `Status` succeeded before E2E. The lifecycle action repacked and restarted Foundry with the changed Items.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `toObject` and embedded Item access; [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `createEmbeddedDocuments`/`deleteEmbeddedDocuments`/`update`; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) `update` and Actor-owned effects; [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) embedded Token and Region operations; [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) `toObject`/`testInsideRegion`; [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) `testPoint`/`tokens`; [generic document update Hook](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) confirms `updateActor` and `updateCombat` receive `(document, changed, options, userId)` after updates on connected clients. [deepClone](https://foundryvtt.com/api/v14/functions/foundry.utils.deepClone.html), [getProperty](https://foundryvtt.com/api/v14/functions/foundry.utils.getProperty.html), and [setProperty](https://foundryvtt.com/api/v14/functions/foundry.utils.setProperty.html) cover the existing source-data copy and dotted-path override operations. The [community API guide](https://foundryvtt.wiki/en/development/api) was checked for helper guidance; use the versioned official signatures as authority. Existing usage is in `spell-spheres.js`, `summoned-creatures.js`, `zone-lifecycle.js`, and `combat-turn-hooks.js`. No new helper or Hook is needed.

## UI acceptance contract

Not applicable. The change adds data consumed by existing Foundry surfaces; it does not alter rendered layout, section order, controls, CSS, or theme. The E2Es still assert visibility of their existing spell and result controls.

## Cases

### RV-01 — Sphere ability remains live after source packing

- **Trace:** elemental Sphaero scenarios; tasks 2.1 and 4.1.
- **Status:** pass.
- **Fixture/setup:** ran `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` after pack/restart against the reference Ignisphaero caster, sphere, target, and combat fixtures. Per-clone damage-type and numeric-profile assertions passed in the source unit suite.
- **Visible player path:** open the real caster/sphere sheets; use the sphere's visible detonation action and the E2E's visible concentration and combat controls.
- **Expected visible result:** sphere Token and owner action are present; blast chat/damage occurs exactly once for manual, concentration-loss, and owner-turn expiry paths, followed by sphere/marker cleanup. Elemental side-effect mapping of each new clone is separately asserted in source tests; any newly necessary runtime branch requires an additional ability E2E.
- **Visual assertion:** existing control visibility only; no layout or theme change to inspect.
- **State corroboration:** exact created Token/marker and chat deltas; target damage; no duplicate blast; no lingering sphere after each termination.
- **`page.evaluate` use:** fixture setup, state inspection, deterministic edge-case trigger, and cleanup as in the existing E2E; the central owner action was a visible click.
- **Console/page errors:** the E2E's GM/player diagnostic array was empty at its asserted checkpoints; no unexpected diagnostic was reported.
- **Evidence:** E2E-051 passed 1/1 in 1.3m, including its exact blast/cleanup assertions; its owner-action screenshot path is `test-results/e2e-051-ignisphaero-action.png`. `npm test` passed 78 suites/990 tests for the full data and runtime unit suite.
- **Cleanup:** remove only recorded fixture Token, Actor, Item, ActiveEffect, Combat, and chat IDs; restore Actor, ownership, pause state, dice override, and targets.
- **Result / unverified boundary:** shared sphere path passed. The five new elements were verified by source assertions, not by five live casts or a per-element side-effect E2E.

### RV-02 — Creature summon ability remains live after source packing

- **Trace:** direct summon counterpart scenarios; tasks 2.2 and 4.1.
- **Status:** pass.
- **Fixture/setup:** ran `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` after pack/restart. Source tests passed for the two clone profiles, fixed Krähenschwarm UUID, `untot` selection, and manual beta boundaries.
- **Visible player path:** open the caster sheet and spell dialog, select the established summon controls, submit the roll, and observe the summoned Token and applicable Beherrschungsprobe flow.
- **Expected visible result:** one correct summon appears from the configured pack with the existing amplification or creature filter; owner-turn expiry removes only the owned summon. The reference tests exercise Krähenruf and Skelettarius flows, with clone-specific mappings asserted in data tests.
- **Visual assertion:** existing dialog, summoned Token/sheet, and domination control visibility; no layout or theme change.
- **State corroboration:** summon source/type, Token and Actor IDs, amplified WS/AT/TP where applicable, exact expiry and no unrelated deletion.
- **`page.evaluate` use:** fixture creation, inspection, cleanup, and documented low-level expiry setup only; casting path remains visible where the existing E2E offers it.
- **Console/page errors:** no unexpected diagnostic was reported in the passing suite; the Skelettarius case captures console and page errors for failure diagnosis.
- **Evidence:** E2E-035 passed 4/4 in 54.2s. The suite writes `kraehenruf-summon.png` and `skelettarius-picker.png` to its Playwright output directory.
- **Cleanup:** remove recorded summons, Tokens, Items, effects, Combat, and chat; restore resource, settings, targets, and dice overrides.
- **Result / unverified boundary:** shared fixed-source and `untot` summon paths passed. The two clone Items were checked by source tests; they were not individually cast live. Automated corpse placement and delayed readiness remain outside the authored profiles.

### RV-03 — Antimagical suppression remains skill scoped

- **Trace:** single-skill suppression, six-skill Elementarbann, and other-form isolation scenarios; tasks 2.3 and 4.1.
- **Status:** pass.
- **Fixture/setup:** ran `e2e/cases/e2e-037-structured-spell-modifications/e2e-037-structured-spell-modifications.spec.ts` after pack/restart. Source and real-resolver unit tests passed for all nine clone Items, Elementarbann's six matching skills, unrelated-skill exclusion, and unchanged other forms.
- **Visible player path:** open the caster sheet and the existing antimagical spell dialog, inspect/select `Magie unterdrücken` and its profile through the visible form controls. Use the existing E2E's Zone and roll assertions for live effect evidence.
- **Expected visible result:** the selected suppression form creates the established one-hour, 16-step persistent Zone; contained matching rolls receive `-8` plus `-4` per Mächtige-Magie QS, unrelated rolls do not; removing the Zone removes only its owned effect. Other forms do not inherit suppression.
- **Visual assertion:** existing form section and `Magie unterdrücken` option visible; no layout or theme change.
- **State corroboration:** live Dämonenbann assertions covered 16-step circular Region geometry, caster inclusion, Zone-owned effects on two contained Actors, no effect outside, `Dämonisch` `-8`/`-12` at zero/one QS, `Antimagie` 0, and removal of owned effects after Region deletion. The visible form test checked all four options and the one-hour suppression profile text. Elementarbann's six-skill selector was verified in the real-resolver unit test, not this E2E.
- **`page.evaluate` use:** the form-selection case opened the real sheet/dialog and clicked `Magie unterdrücken`; the Zone/roll case invoked the existing resolver and `createPersistentZone` directly within Foundry via `page.evaluate`. Its Zone evidence is API-level, not a visible spell cast.
- **Console/page errors:** no unexpected diagnostic was reported in the passing suite; it does not have a suite-wide diagnostic collector.
- **Evidence:** E2E-037 passed 7/7 in 38.3s. The form dialog screenshot path is `test-results/daemonban-spell-modifications.png`.
- **Cleanup:** delete only recorded Region, Item, effect, Token, and chat IDs; restore settings, targets, and baseline Actor state.
- **Result / unverified boundary:** shared form rendering and suppression Region/modifier path passed. The reference E2E uses Dämonenbann; no newly authored antimagical Item was cast live, and the Zone test is API-level. The nine source mappings and Elementarbann's six-skill selection are established by source and real-resolver unit tests.

## Teardown record

- **Created IDs removed:** all three passing suites completed their ID-scoped `finally`/`afterEach` cleanup for their created Tokens, Items, effects, summons, Regions, Actors, and Combat documents as applicable. The generated IDs were tracked in the test fixtures but not retained in this summary.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-051 restored its caster snapshot, ownership, pause state, dice source, and test documents; E2E-035 restored its caster snapshot, creature pack setting, dice source, chat, and test documents, then asserted the canonical Actor baseline; E2E-037 removed its created Item/effect IDs, cleared chat, and asserted the canonical baseline. The suppression test also deleted its own Regions, Tokens, and outside Actor in `finally`.
- **Termination/failure cleanup verified:** normal pass cleanup completed without a reported failure. The test code has `finally`/`afterEach` failure cleanup; forced process termination was not exercised.

## Manual confirmation

None recorded.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics and disposition:** none reported by the three passing suites; E2E-037 lacks a suite-wide collector, so this conclusion is limited to test output.
- **Runtime validation conclusion:** `npm run pack-all` compiled 15 packs; `PackAndRestart` and `Status` succeeded; `npm test` passed 78 suites/990 tests; `npm run lint` passed; required E2Es passed (E2E-051 1/1, E2E-035 4/4, E2E-037 7/7). Shared runtime behavior is verified by reference spell E2Es, while individual clone data and Elementarbann selector behavior are verified by source and real-resolver unit tests. No per-clone live cast is claimed.
