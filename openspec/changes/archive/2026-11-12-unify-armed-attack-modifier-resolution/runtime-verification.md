# Runtime Verification: unify-armed-attack-modifier-resolution

**Scope:** runtime-relevant

**Status:** complete

**World:** ilaris-e2e-world-v14363-r1 (separate clean test copy)

**Server:** http://127.0.0.1:30001 (stopped after verification)

## Traceability and cases

| Case  | Requirement / task                                 | Status | Required observation                                                                                                                                                                           |
| ----- | -------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Unified melee and ranged AT ledger; tasks 3.1, 3.3 | pass   | E2E-033 verifies selected and suppressed sources and the total in ranged combat. A focused melee case verifies the visible suppression reason, +8 total, matching roll and charge consumption. |
| RV-02 | Armed lifecycle; task 3.1                          | pass   | E2E-033 passes all nine cases, including suppressed charge consumption, miss, target-owned defense and hit damage.                                                                             |
| RV-03 | Effect sheet disclosure; task 3.3                  | pass   | E2E-033 shows configured bonus, scope and charges. The screenshot was inspected for ordering and clipping.                                                                                     |

## Environment and blocker

On 2026-11-11 a separate test data copy at `C:\Users\padiq\AppData\Local\FoundryVTT-Ilaris-E2E-Clean-20261111` was made from the stopped isolated baseline and launched on port 30001 with the lifecycle helper. On that copy alone, the Foundry embedded-document API removed the invalid `Test` property from HatAlles (`ZMBBIaM2yBik12l4`), CustomAnderthalbhänder (`G0eTvLBQsr0YIBLu`); its other properties, `Zweihändig` and `Reittier`, were retained. No LevelDB files were edited directly. E2E-033 then passed all nine cases serially, including two-user ranged defense and melee suppression. Both clients recorded warnings and errors; the `Test` warning was not accepted. The specific Foundry numeric ActiveEffect mode warning remains the only classified upstream exception on the GM path. Each case used temporary Actor clones, deleted its owned clone, Token and player IDs, restored settings, targets, dice and chat, and passed the canonical baseline check. The dedicated server was stopped through the lifecycle helper after its PID and data path were confirmed; the earlier test instance remains separate. The effect-sheet screenshot at evidence/Falkenauge-Meisterschuss-effect.png and ranged summary at evidence/Falkenauge-ranged-suppressed-preview.png were inspected. The latter is cropped to the summary; the test separately opens and asserts the suppression disclosure.

## UI acceptance

The attack dialog presents ordinary modifier rows with source names and one total. The effect sheet retains its armed-effect summary with trigger, scope, source-item restriction, current charges, configured bonus and hit-only damage. Theme-specific appearance is outside this change.

## Attack-start to outcome trace

1. Both attack handlers clear the previous damage formula and create a new resolution ID before preparing the attack. After maneuver selection and modifier updates, they capture `getArmedAttackContext(actor, attackType, item.id)` before evaluating the roll.
2. Each captured candidate contains `effectId`, classified `source`, `sourceName`, numeric `attackBonus`, deep-cloned `damage`, `parentItemId`, `applicationId`, and captured `onExhaust`. Scope, positive charges, and optional source-item identity are checked before inclusion. The source document itself is not retained in the candidate.
3. The AT resolver receives that captured context, explicit `attackType`, and existing skill/talent/item context. Ordinary `ilarisModifiers` are resolved from the Actor's current applicable effects; armed candidates are read only from the passed context and are not re-matched from current documents. It returns numeric value, dice formulas, selected/suppressed/invalid rows, and their source names/statuses. Dialog formula and visible total use the same result.
4. If no target resolution is needed, melee resolves the snapshot locally after the roll; ranged does so on a miss or when no target is selected. A confirmed hit returns the captured damage formula; other outcomes return no armed damage, while each eligible effect consumes one current charge.
5. For target-owned defense, the initiating client stores `{initiatorUserId, actor, context, dialogId}` in a pending map under the resolution ID. The defense prompt carries only the opaque resolution ID, initiating user ID, and outcome. The initiating client removes the pending entry before resolution, consumes from the retained snapshot, applies hit-only damage to the matching dialog, and emits `armedAttackResolved` with `{dialogId, resolutionId, damageFormula}`. Duplicate or stale resolution IDs return false. Existing `resolveArmedAttackDefense` socket handling delegates to this same path.

Foundry v14 API audit: `Actor.updateEmbeddedDocuments` accepts an embedded document name and differential update objects; `Actor.deleteEmbeddedDocuments` accepts an embedded name and IDs; `ActiveEffect.update` accepts differential update data. Those signatures match the charge and cleanup calls. No Hook signature changed. Official v14 `foundry.utils.deepClone` is documented for recursively copying simple object/array data, which fits the captured damage configuration. The community API page was consulted but exposed no readable helper guidance. No persisted schema or compendium `_source/` changes were found; rollback is a code/template revert.

The captured payload retains only the lifecycle fields needed later. Deep-cloning the nested damage data ensures edits to the source effect after capture do not change this attack's eventual damage.

## Final assessment

The ranged and melee paths, charge/defense lifecycle and effect-sheet disclosure passed in the nine-case clone run with strict GM and player-client diagnostics on the separately prepared test copy.
