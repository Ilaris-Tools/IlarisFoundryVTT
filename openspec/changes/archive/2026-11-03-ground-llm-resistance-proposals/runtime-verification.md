# Runtime Verification: ground-llm-resistance-proposals

**Scope:** runtime-relevant
**Status:** pass with noted split coverage
**World:** isolated copy of `ilaris-e2e-world-v14363-r1` on port `30001`; active port `30000` world untouched
**Source revision:** working tree

## Applicability

The generator, review, Item editor, and target-owner resistance flow change.

## Traceability

| Case  | Requirement                             | Visible behavior                                                                                                      |
| ----- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Wahrnehmung/Wachsamkeit grounding       | Editor shows valid skill and talent after GM accepts the proposal.                                                    |
| RV-02 | Separate damage and resistance outcomes | Feuer damage/Nachbrennen and an independent resistance appear on separate cards; target owner sees the correct check. |
| RV-03 | Unsupported PA and orphan resistance    | GM sees manual remainder or validation error; Item is unchanged for unsafe output.                                    |

## Preconditions and baseline

- **World/users:** baseline GM and target player, E2E-059/027/026 fixtures.
- **Items/settings:** temporary spell Item, configured skill/talent packs, Feuer damage type, LLM endpoint stub; snapshot all changed settings and document IDs.
- **Restart action:** lifecycle `Status` checked port `30000`; an isolated baseline with private packs was launched and restarted through `fvtt launch --config` because the lifecycle helper could not identify the active port `30000` listener. No compendium `_source` data changed.
- **APIs consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), [community API guide](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Surface/order:** generator and review before Automation; accepted resistance fields in their normal Pre-Effect card.
- **Must remain visible:** correct skill/talent pairing, separate rule clauses, manual PA boundary, old/new comparison.
- **Theme:** existing theme; no new styling planned.
- **Evidence:** E2E-059 [spell review screenshot](../codify-pre-effect-authoring-knowledge/evidence/spell-review.png) inspected; E2E-027 skill and talent dropdown cases passed. The review shows separate clauses and explicit manual PA; old/new JSON is scrollable. No theme styling changed.

## Cases

### RV-01 — Valid pair

- **Status:** pass
- **Path:** GM generates, reviews, accepts, saves, reopens, and inspects Wahrnehmung/Wachsamkeit controls.
- **Expected:** both names resolve to configured pack entries; no unavailable warning.
- **State/cleanup:** E2E-059 removed the temporary Item; E2E-027 restored its authored Item. The configured catalog was read from the actual pack indexes.
- **Evidence:** E2E-059 accepted a generated paired resistance and reopened the Item; E2E-027's skill and compatible talent dropdown tests both passed. Unit tests cover the exact `Wahrnehmung (Wachsamkeit)` relationship and invalid/missing catalog cases.

### RV-02 — Independent outcome

- **Status:** pass with split coverage
- **Path:** GM reviews mixed Feuer/resistance proposal; target player answers the resulting check.
- **Expected:** damage and automatic Nachbrennen remain independent; only the linked branch outcome follows resistance.
- **State/cleanup:** E2E-059 removed its generated spell Item; E2E-026 restored the Actor, embedded Items, dice source, target-selection setting, effects, and chat after each target-owner flow.
- **Evidence:** E2E-059 verified the accepted instant damage card has no `avoidTest` and the separate card has `resistanceOutcomes`; E2E-026's visible failed/successful resistance branches and unpurchased configured talent cases passed. The browser cases do not cast the newly generated mixed spell end-to-end; parser/runtime schema equivalence and the split browser paths are the evidence for that boundary.

### RV-03 — Unsafe output

- **Status:** pass
- **Path:** GM reviews an unsupported PA branch, wrong pair, or orphan resistance.
- **Expected:** no guessed VT mapping and no unsafe Item mutation.
- **State/cleanup:** E2E-059 compared persisted Item data before and after rejection and restored LLM settings.
- **Evidence:** E2E-059 showed the unsupported `-4 PA` remainder in the GM review, and a wrong talent produced a non-accepting manual review without Item mutation. Unit tests reject orphan resistance and combined instant damage/avoidTest.

## Teardown record

E2E-059 deleted temporary world Items and restored both clients' LLM settings in `finally`. E2E-026 and E2E-027 restored their fixtures. The published baseline check passed on subsequent cases.

## Final assessment

Pass with the split coverage noted in RV-02. Full unit suite: 98 suites and 1,327 tests passed. Lint and strict OpenSpec validation passed. Independent reviewer gate: `PASS`.
