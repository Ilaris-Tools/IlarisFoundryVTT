# Runtime Verification: complete-armed-attack-spell-coverage

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** active working tree

## Applicability

The change updates packed spell Items, a rendered item-sheet control, materialized ActiveEffects, and combat attack modifiers. Foundry runtime verification is required.

## Traceability

| Case  | Requirement scenario / task                                                   | Player-visible behavior                                                                                                                 |
| ----- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Armed combat: Attack bonus amplification is independent; Falkenauge scenarios | Cast on selected actor, see one charge and the increased ranged modifier, then see charge removal on matching attack.                   |
| RV-02 | Neun Streiche manual bounded prior hits                                       | Enter prior hits when casting, see one charge and Mächtige attack modifier, then see damage only on a confirmed hit and charge removal. |
| RV-03 | Armed combat: Legacy trigger label                                            | Open pre-effect editor and read “Nächster passender Angriff” with controls in their previous order.                                     |

## Preconditions and baseline

- **World / user / scene:** dedicated E2E world, GM session, published baseline, active scene if attack targeting needs tokens.
- **Actors, items, packs, and settings:** `HatAlles` and a selected target where needed; source Items in `Ilaris.zauberspruche-und-rituale` and `Ilaris.liturgien-und-mirakel`; available melee and ranged weapons.
- **Baseline IDs/state to restore:** snapshot Actor, embedded Item/effect IDs, chat messages, targets, settings, and any created tokens.
- **Restart action:** initial `Status` found server unreachable; two `PackAndRestart` runs compiled the changed spell and maneuver sources and brought Foundry to readiness; a later `Restart` loaded the damage-code correction.
- **Foundry v14 API / wiki references consulted:** [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html), [community API wiki](https://foundryvtt.wiki/en/development/api). No new Hook.

## UI acceptance contract

- **Affected surfaces:** spell item pre-effect editor, spell cast dialogue, attack dialogue, Held `Effekte` tab.
- **Required order / placement:** in armed editor trigger then scope then AT-Bonus with its amplification controls then advanced inputs/damage/charges; `Effekte` tab retains its existing layout and Ladungen column.
- **Must remain visible / unchanged:** target selector where applicable, Neun Streiche manual `Bisherige Treffer auf Ziel`, `Ladungen: 1` before a matching attack, effect row removed after final charge.
- **Shared vs. concrete ownership:** shared armed editor partial renders control data; Held sheet owns its tab order.
- **Theme scope:** one theme; no color or CSS change.
- **Visual reference:** written contract above and existing UI prior to this change.

## Cases

### RV-01 — Falkenauge casts and consumes

- **Trace:** Falkenauge scenarios; tasks 4.1 and 4.3.
- **Status:** pass.
- **Fixture/setup:** import owned source Item if absent, record exact IDs, prepare a selected target and ranged weapon.
- **Visible player path:** actor sheet → spell cast dialogue → choose Mächtige QS and target → cast → target's `Effekte` tab → ranged attack dialogue → submit attack → `Effekte` tab.
- **Expected visible result:** one charge before, +6 AT with one QS, then no effect row after the next matching attack; melee does not spend it. Miss consumption is covered separately by the armed resolver unit test.
- **Visual assertion:** screenshot effect tab before and after; inspect placement and overflow.
- **State corroboration:** effect `remainingCharges` before and exact effect ID absent after.
- **`page.evaluate` use:** fixture setup, document inspection, and cleanup only.
- **Console/page errors:** capture and investigate.
- **Evidence:** E2E-033 visible Falkenauge case passed; `test-results/e2e-033-armed-combat-effec-caee1-actor-for-one-ranged-attack-chromium/Falkenauge-Meisterschuss-charged.png` and `Falkenauge-Meisterschuss-consumed.png` show the row before and after. The same-weapon roll difference was +6. The melee attack left one charge; the ranged attack removed it.
- **Cleanup:** restore captured Actor, target, chat, and case-owned IDs.
- **Result / unverified boundary:** pass; tested in the dedicated GM world with its selected other Actor.

### RV-02 — Neun Streiche casts and consumes

- **Trace:** Neun Streiche scenario; tasks 4.2 and 4.3.
- **Status:** pass.
- **Fixture/setup:** import owned source Item if absent and prepare a melee weapon.
- **Visible player path:** actor sheet → spell cast dialogue → enter prior hits and Mächtige QS → cast → `Effekte` tab → attack dialogue → submit attack → `Effekte` tab.
- **Expected visible result:** one charge before, +2 AT with one QS, hit-only bounded extra damage, then no effect row.
- **Visual assertion:** screenshot effect tab before and after; inspect placement and overflow.
- **State corroboration:** stored bounded input and exact effect ID absent after.
- **`page.evaluate` use:** fixture setup, document inspection, and cleanup only.
- **Console/page errors:** capture and investigate.
- **Evidence:** E2E-033 visible Neun Streiche case passed; `test-results/e2e-033-armed-combat-effec-1a4b2-ged-attack-with-manual-hits-chromium/Neun-Streiche-in-einem-charged.png` and `Neun-Streiche-in-einem-consumed.png` show the row before and after. The same-weapon attack roll difference was +2 and the visible damage action evaluated a `5d6` addend.
- **Cleanup:** restore captured Actor, target, chat, and case-owned IDs.
- **Result / unverified boundary:** pass. The narrow `Ladungen` column wraps its text in the before screenshot; this pre-existing tab presentation is outside this combat change and does not obscure the value.

### RV-03 — Editor caption and order

- **Trace:** Legacy trigger label; task 3.1.
- **Status:** pass.
- **Fixture/setup:** open a temporary or owned spell Item with armed pre-effect.
- **Visible player path:** item sheet → pre-effect editor → armed section.
- **Expected visible result:** correct German trigger caption, bonus controls beside AT-Bonus, existing later controls retained.
- **Visual assertion:** screenshot of item sheet, inspect hierarchy, clipping, and label.
- **State corroboration:** persisted trigger remains `nextSuccessfulAttack`.
- **`page.evaluate` use:** fixture setup and inspection only.
- **Console/page errors:** capture and investigate.
- **Evidence:** E2E-033 visible item-editor case passed; `test-results/e2e-033-armed-combat-effec-df9e7-and-adjacent-bonus-controls-chromium/armed-attack-editor.png` was inspected. The trigger caption and AT bonus/checkbox/per-QS controls are visible in the required order without clipping; the stored key remains `nextSuccessfulAttack`.
- **Cleanup:** remove only temporary Item IDs.
- **Result / unverified boundary:** pass.

## Teardown record

- **Created IDs removed:** visible E2E cases removed their imported owned Items, cast effects, and case-owned target Token; each test's baseline assertion passed after cleanup.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-033 teardown restored both Actor snapshots, target-selection setting, exact prior dice source, selected targets, and chat; baseline passed.
- **Termination/failure cleanup verified:** teardown ran on the earlier failing attempts and final passing run; baseline passed on the final run.

## Manual confirmation

No manual runtime confirmation yet.

## Final assessment

- **Passed cases:** RV-01, RV-02, RV-03; targeted E2E-033 suite 5/5 passed.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics and disposition:** none in the passing visible cases; the earlier `5W6` page error led to a code correction and passed rerun.
- **Runtime validation conclusion:** all three change-specific visible Foundry cases passed with clean diagnostics and baseline cleanup. The narrow `Ladungen` column wraps its caption on the baseline Held sheet; the charged value remains legible.
- **Independent review:** PASS. The reviewer found no material correctness, regression, or test-integrity issue after the E2E roll helper was changed to one visible click and a predicate wait.
