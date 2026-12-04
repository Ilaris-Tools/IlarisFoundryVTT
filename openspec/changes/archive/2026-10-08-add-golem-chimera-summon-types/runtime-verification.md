# Runtime Verification: add-golem-chimera-summon-types

**Scope:** runtime-relevant
**Status:** passed
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** uncommitted current checkout

## Applicability

Spell compendium source data changes the player-visible creature type selector. The packed source and the current no-match behavior require a Foundry runtime check.

## Traceability

| Case  | Requirement scenario / task                                                                                   | Player-visible behavior                                                       |
| ----- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| RV-01 | Golem spells declare the Golem type; default pack has no matching categorized Actor; tasks 3.4 and 4.1–4.2    | _Stein wandle!_ offers `golem` and shows the no-match warning                 |
| RV-02 | Chimaeroform declares the Chimera type; default pack has no matching categorized Actor; tasks 3.4 and 4.1–4.2 | _Chimaeroform Hybridgestalt_ offers `chimaere` and shows the no-match warning |

## Preconditions and baseline

- **World / user / scene:** dedicated `ilaris-e2e-world-v14363-r1`, GM, active grid Scene.
- **Actors, items, packs, and settings:** canonical `HatAlles` caster, packed spell Items, configured `Ilaris.kreaturen`; no default-pack `golem` or `chimaere` Actor.
- **Baseline IDs/state to restore:** E2E fixture snapshots the canonical caster, settings, dice source, and any temporary Item/Token IDs.
- **Restart action:** `PackAndRestart` after `_source/` editing, then `Status` immediately before E2E.
- **Foundry v14 API / wiki references consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [community API wiki](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

Not applicable: this change authors spell data and does not modify the existing casting dialog layout. The E2E cases still assert the type selector, creature selector, and warning through the visible dialog.

## Cases

### RV-01 — Packed Stein wandle! exposes Golem type

- **Trace:** Golem spells declare the Golem type; default pack has no matching categorized Actor; tasks 3.4, 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** copy the packed spell onto the test caster; use configured `Ilaris.kreaturen` and capture temporary IDs.
- **Visible player path:** open the caster sheet, open the packed spell's cast dialog, inspect the `golem` type and creature selectors.
- **Expected visible result:** `golem` appears; no matching Actor appears; the existing German warning is visible.
- **Visual assertion:** controls and warning are visible in the existing dialog; no new layout contract.
- **State corroboration:** packed source has exactly one `golem` summon profile; no summon token appears.
- **`page.evaluate` use:** fixture setup, packed/document inspection, and exact-ID cleanup only.
- **Console/page errors:** no page errors or unexpected console diagnostics; the expected missing-creature warning was observed during the cast attempt.
- **Evidence:** E2E-035 passed on 2026-10-05 after `PackAndRestart` and `Status`; the packed spell showed `golem`, zero creature options, and the German no-match warning. A visible cast attempt produced the missing-creature warning and no new Actor or Token.
- **Cleanup:** temporary Item/Token IDs and shared fixture baseline.
- **Result / unverified boundary:** passed for the current default pack. A Golem Actor must be categorized before the spell can create a token from that pack.

### RV-02 — Packed Chimaeroform exposes Chimera type

- **Trace:** Chimaeroform declares the Chimera type; default pack has no matching categorized Actor; tasks 3.4, 4.1–4.2.
- **Status:** passed
- **Fixture/setup:** copy the packed spell onto the test caster; use configured `Ilaris.kreaturen` and capture temporary IDs.
- **Visible player path:** open the caster sheet, open _Chimaeroform Hybridgestalt_, inspect the `chimaere` type and creature selectors.
- **Expected visible result:** `chimaere` appears; no matching Actor appears; the existing German warning is visible.
- **Visual assertion:** controls and warning are visible in the existing dialog; no new layout contract.
- **State corroboration:** packed source has exactly one `chimaere` summon profile; no summon token appears. `Weißer Hetzer` remains `daimonid`.
- **`page.evaluate` use:** fixture setup, packed/document inspection, and exact-ID cleanup only.
- **Console/page errors:** no page errors or unexpected console diagnostics; the expected missing-creature warning was observed during the cast attempt.
- **Evidence:** E2E-035 passed on 2026-10-05 after `PackAndRestart` and `Status`; the packed spell showed `chimaere`, zero creature options, and the German no-match warning. A visible cast attempt produced the missing-creature warning and no new Actor or Token.
- **Cleanup:** temporary Item/Token IDs and shared fixture baseline.
- **Result / unverified boundary:** passed for the current default pack. A Chimera Actor must be categorized before the spell can create a token from that pack.

## Teardown record

- **Created IDs removed:** temporary caster Token and copied spell Item IDs were removed by the E2E-035 `afterEach` cleanup; the tests also captured any unexpected new Token or Actor IDs for removal.
- **Settings, targets, documents, chat, map objects, and effects restored:** the creature-pack setting, caster snapshot, dice source, and chat were restored, followed by the shared baseline assertion.
- **Termination/failure cleanup verified:** the first run failed only on an expected warning being classified as unexpected; fixture cleanup completed, and the rerun passed all seven cases.

## Final assessment

- **Passed cases:** RV-01 and RV-02; all seven E2E-035 cases passed in 1.2 minutes.
- **Failed / blocked / not-run cases:** none in the final run.
- **Unexpected console diagnostics and disposition:** none. The first run exposed an assertion error: Foundry also logs the deliberately expected missing-creature warning to the console. The test now permits only that exact warning during the cast phase; all other diagnostics still fail.
- **Runtime validation conclusion:** the packed type profiles appear in the real cast dialog, and an empty default-pack selection does not create a creature. Successful summoning of a Golem or Chimera remains unverified until a matching Actor is available.

## Independent review

**Decision: PASS_WITH_NOTES.** The reviewer found the three source profiles and regression tests consistent with the existing summon behavior. The current default pack has no `golem` or `chimaere` Actor, so these spells require a matching creature source before they can create a token; this documented boundary does not block the source-data change.
