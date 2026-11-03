# Runtime Verification: generate-maneuver-pre-effects

**Scope:** runtime-relevant
**Status:** pass
**World:** isolated copy of `ilaris-e2e-world-v14363-r1` on port `30001`; active port `30000` world untouched
**Source revision:** working tree

## Applicability

The maneuver Item sheet gains a generator and a reviewed persistent Pre-Effect path; a generated defensive effect must target the attacker after a successful defense.

## Traceability

| Case  | Requirement                   | Visible behavior                                                                       |
| ----- | ----------------------------- | -------------------------------------------------------------------------------------- |
| RV-01 | GM review and player denial   | GM sees proposal before Automation; player has no generator action.                    |
| RV-02 | Binden-style defensive effect | Defender's winning defense applies the reviewed opponent penalty to the attacker only. |

## Preconditions and baseline

- **World/users:** baseline GM, defender player, attacker and defender Actors, maneuver pack.
- **Items/settings:** temporary maneuver Item and LLM endpoint stub; snapshot Item, Actor effects, chat, and LLM settings.
- **Restart action:** lifecycle `Status` checked port `30000`; the isolated baseline and private system packs were launched and restarted with `fvtt launch --config` because the helper could not identify the active listener PID. No compendium `_source` data changed.
- **APIs consulted:** [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [community API guide](https://foundryvtt.wiki/en/development/api).

## UI acceptance contract

- **Surface/order:** maneuver-specific generator action and review before the shared Automation section.
- **Must remain visible:** assessed rule, old/new Pre-Effects, explicit GM acceptance, unsupported/manual remainder.
- **Theme:** existing theme; no new styling planned.
- **Evidence:** inspected [maneuver sheet](evidence/maneuver-sheet.png) and [review detail](evidence/maneuver-review.png), plus E2E-035 defense result. The maneuver button and review precede Automation, the classification is localized, and the old/new JSON comparison is scrollable. No theme styling changed.

## Cases

### RV-01 — Maneuver review

- **Status:** pass
- **Path:** GM opens temporary maneuver, generates, reviews, accepts/cancels; player opens same Item.
- **Expected:** only accepted Pre-Effects persist; player has no action; stale or unsupported output is rejected.
- **State/cleanup:** E2E-059 deleted the temporary maneuver Item and restored GM/player LLM settings.
- **Evidence:** E2E-059 passed GM generate/cancel/accept/reopen and player exclusion; the Item was unchanged until acceptance. Unit tests cover stale Item, unsupported trigger/target, spell-only fields, and manual review for rejected output.

### RV-02 — Defense target direction

- **Status:** pass
- **Path:** defender uses generated Binden-style effect during visible defense flow.
- **Expected:** defense cost affects defender's current roll; continuing penalty applies to attacker only after a win.
- **State/cleanup:** E2E-035 restored the maneuver-pack setting, deleted its temporary compendium copy, and restored Actor/effect/chat state in teardown.
- **Evidence:** E2E-035 passed after final validator changes. It parsed a generated Binden-style effect into the temporary trusted pack, then used the visible defense flow and asserted the attacker-only effect and defender's immediate VT cost. Runtime expiry remains covered by the existing adjacent Binden case.

## Teardown record

E2E-059 and E2E-035 teardown completed without failure. The temporary trusted compendium copy was removed; the active world was not used. Subsequent browser cases passed baseline checks.

## Final assessment

Pass. Full unit suite: 98 suites and 1,327 tests passed. Lint and strict OpenSpec validation passed. Independent reviewer gate: `PASS`.
