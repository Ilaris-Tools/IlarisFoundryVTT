# Runtime Verification: add-weapon-enchantments

**Scope:** `runtime-relevant`
**Status:** `passed`
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `worktree on feature/effect-extension-2 after implementation`

## Applicability

This change adds an interactive supernatural-dialog selector, persistent
embedded Item state, weapon-sheet controls, and a combat-dialog modifier. Each
must be verified through the rendered Foundry player path as well as by exact
document inspection.

## Traceability

| Case  | Requirement scenario / task                | Player-visible behavior                                                                                |
| ----- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| RV-01 | `Bannschwert enchants one weapon`; task 11 | A caster selects one owned weapon, succeeds with Bannschwert, and sees its active enchantment.         |
| RV-02 | `weapon-enchantments`; task 12             | A marked banishment gets +2; an ordinary attack does not; releasing one binding leaves another intact. |

## Preconditions and baseline

- **World / user / scene:** `ilaris-e2e-world-v14363-r1`, GM user, a prepared actor with two owned weapons.
- **Actors, items, packs, and settings:** Bannschwert from `Ilaris.zauberspruche-und-rituale`; target-selection setting is restored in teardown.
- **Baseline IDs/state to restore:** created weapon enchantment application IDs, created chat messages, dialog state, and any changed setting.
- **Restart action:** `PackAndRestart`, because Bannschwert source data changes; then `Restart` for the final template/code state if required.
- **Foundry v14 API / wiki references consulted:** [Item API](https://foundryvtt.com/api/classes/foundry.documents.Item.html), [Actor API](https://foundryvtt.com/api/classes/foundry.documents.Actor.html), and [community Active Effect guidance](https://github.com/foundry-vtt-community/wiki.js/blob/main/development/api/document/active-effect.md).

## UI acceptance contract

- **Affected surface(s):** supernatural dialog; melee and ranged weapon Item sheets; melee attack dialog.
- **Required order / placement:** the weapon selector follows armed inputs and precedes creature summoning; `Aktive Verzauberungen` follows weapon properties and precedes `Eigene Mod.`; the unchecked banishment checkbox belongs to existing pre-manoeuvre controls.
- **Must remain visible / unchanged:** existing spell modifications, target selection, manoeuvres, and the original weapon fields remain visible and in their prior relative order.
- **Shared vs. concrete ownership:** selection state is dialog-only; each concrete weapon-sheet template owns its lifecycle section; combat owns the explicit context checkbox.
- **Theme scope:** `not applicable`; no theme-sensitive colors or CSS are introduced.
- **Visual reference:** this written acceptance contract and an E2E screenshot captured after rendering each changed surface.

## Cases

### RV-01 — select and bind a weapon

- **Trace:** `weapon-enchantments` / `Bannschwert enchants one weapon`; task 11.
- **Status:** `passed`
- **Fixture/setup:** a GM-owned actor with two embedded weapons and the unmodified Bannschwert item.
- **Visible player path:** open Bannschwert's supernatural dialog, select one weapon, cast successfully, then open that weapon's Item sheet.
- **Expected visible result:** selection appears in its specified dialog position; only the selected weapon lists an active magical Bannschwert binding and its persistent release control.
- **Visual assertion:** screenshot records selector and sheet section order without clipping.
- **State corroboration:** inspect the selected Item's `flags.ilaris.weaponEnchantments` application payload.
- **`page.evaluate` use:** setup, inspection, and cleanup only; no cast or release action.
- **Console/page errors:** collect and investigate before passing.
- **Evidence:** `test-results/e2e-049-weapon-enchantment-dd01b--releases-only-that-binding-chromium/bannschwert-selector.png` and `bannschwert-weapon-sheet.png` from the passing E2E-049 run.
- **Cleanup:** remove only created application IDs and restore baseline documents.
- **Result / unverified boundary:** The selected owned weapon alone received a persistent Item-bound payload and visible release control. Temporary expiry is covered by the focused unit test.

### RV-02 — contextual bonus and isolated release

- **Trace:** `weapon-enchantments`; task 12.
- **Status:** `passed`
- **Fixture/setup:** two independently bound weapons on one actor.
- **Visible player path:** open the attack dialog, make an ordinary attack, then enable `Bannung beschworener Wesenheit` and roll; open one bound weapon and choose `Bindung lösen`.
- **Expected visible result:** the +2 is absent normally and present only with the explicit checkbox; releasing one binding leaves the other visible and effective.
- **Visual assertion:** screenshot records checkbox placement and weapon-sheet control without clipping.
- **State corroboration:** inspect the roll context and both Item payload arrays.
- **`page.evaluate` use:** setup, inspection, and cleanup only; no roll or release action.
- **Console/page errors:** collect and investigate before passing.
- **Evidence:** `test-results/e2e-049-weapon-enchantment-dd01b--releases-only-that-binding-chromium/bannschwert-attack-dialog.png` and `bannschwert-weapon-sheet.png` from the passing E2E-049 run.
- **Cleanup:** remove created IDs and restore any changed documents/settings.
- **Result / unverified boundary:** The +2 appeared only after the explicit checkbox was selected; releasing one Item payload left the other selected weapon's payload intact.

## Teardown record

- **Created IDs removed:** E2E setup removes only stale `E2E Bannschwert` Items and bindings; teardown restores the actor snapshot.
- **Settings, targets, documents, chat, map objects, and effects restored:** Actor Item state and chat are restored/cleared in E2E teardown; no settings, targets, map objects, or scene effects are changed.
- **Termination/failure cleanup verified:** Passing rerun began from a clean test-owned state and ended through teardown without console or page errors.

## Final assessment

- **Passed cases:** RV-01 and RV-02.
- **Failed / blocked / not-run cases:** none.
- **Unexpected console diagnostics and disposition:** none in the final passing E2E; two dialog-close lifecycle defects found during earlier runs were corrected and covered by the final path.
- **Runtime validation conclusion:** passed; the rendered UI ordering, Item persistence, explicit contextual bonus, isolated release, and teardown are verified.
