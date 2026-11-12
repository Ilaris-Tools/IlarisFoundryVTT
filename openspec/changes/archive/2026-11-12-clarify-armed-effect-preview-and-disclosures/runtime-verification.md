# Runtime Verification: clarify-armed-effect-preview-and-disclosures

**Scope:** `runtime-relevant`
**Status:** `complete`
**World:** Isolated clone of `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30005`
**Source revision:** working tree

## Applicability

This change affects the ActiveEffect configuration sheet, the ranged attack dialog preview, and the Pre-Effect editor summary. Runtime verification is required to confirm visible ordering and that the preview agrees with the attack result and charge lifecycle. The parent coordinator owns browser runtime verification; no user world was modified by this implementation pass.

## Traceability

| Case  | Requirement scenario / task                                                      | Player-visible behavior                                                                                   |
| ----- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| RV-01 | `armed-combat-effects`: Armed ranged bonus is visible in preview; task 3.1       | Falkenauge Tiergeist shows +4 and the correct total before rolling; one charge is spent after resolution. |
| RV-02 | `armed-combat-effects`: Ordinary effect hides the armed summary                  | An ordinary ActiveEffect does not display a Bewaffneter Kampfeffekt section.                              |
| RV-03 | `pre-effect-item-sheet-base`: Disclosure is positioned after the Pre-Effect name | The title precedes Öffnen/Schließen and the row wraps without clipping.                                   |

## Preconditions and baseline

- **World / user / scene:** Isolated clone of the dedicated E2E world on port 30005; original world was untouched.
- **Actors, items, packs, and settings:** Reuse E2E-033 HatAlles, hero, Falkenauge Meisterschuss (Tiergeist), ranged weapon, and actor sheet/dialog fixtures.
- **Baseline IDs/state to restore:** Use E2E-033's recorded IDs and cleanup. Preserve all pre-existing documents, actor fields, targets, settings, messages, and tokens.
- **Restart action:** `Restart` before the E2E run, because JavaScript, template, and CSS behavior changed.
- **Foundry v14 API / wiki references consulted:** [ActiveEffectConfig v14](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html); [Foundry API wiki](https://foundryvtt.wiki/en/development/api). No new API calls or utility helpers are introduced.

## UI acceptance contract

- **Affected surface(s):** ActiveEffect configuration sheet, ranged attack dialog summary, Pre-Effect item sheet card.
- **Required order / placement:** In the Pre-Effect summary, show effect name, disclosure control, then summary chips. In the ranged summary, show Basis FK and a distinct Bewaffneter Kampfeffekt row before the total.
- **Must remain visible / unchanged:** Base FK remains unchanged; armed bonus appears once; charge is consumed once after matching resolution; ordinary modifiers remain separate; disclosure remains a native keyboard-operable details summary with its accessible label.
- **Shared vs. concrete ownership:** Disclosure order belongs to the shared Pre-Effect card partial; ranged preview belongs to FernkampfAngriffDialog; ActiveEffect summary visibility belongs to IlarisActiveEffectConfig context.
- **Theme scope:** `light`; no theme colors or contrast rules changed.
- **Visual reference:** E2E-033 screenshots listed under the corresponding cases; the Tiergeist ranged preview was visually inspected.

## Cases

### RV-01 — Falkenauge Tiergeist ranged preview

- **Trace:** `armed-combat-effects` scenario “Armed ranged bonus is visible in preview”; tasks 3.1 and 3.2.
- **Status:** `passed`
- **Fixture/setup:** Existing E2E-033 HatAlles and hero fixtures; prepare the longbow and one Falkenauge Tiergeist charge through visible player flow.
- **Visible player path:** Open the hero sheet, open the ranged attack dialog, inspect the attack summary, select the caster token as target, and activate the attack summary.
- **Expected visible result:** Record the actual `Basis FK` from the unarmed visible preview. The armed preview preserves that same base value, shows a separate Bewaffneter Kampfeffekt +4 row, and its displayed `1W20` modifier is exactly four higher than the unarmed preview's modifier. The actual roll formula includes +4, its total is four higher than the same-die baseline, and the charged effect disappears after resolution.
- **Visual assertion:** The dialog summary screenshot shows the separate +4 row without clipping. DOM assertions confirm that the displayed ranged modifier increases by exactly four over the visible unarmed baseline.
- **State corroboration:** Confirm the attack result total differs from the unarmed baseline by +4 and exactly one charge was removed.
- **`page.evaluate` use:** Existing E2E-033 uses it for deterministic fixture setup and state corroboration; the player action remains visible UI interaction.
- **Console/page errors:** E2E-033 checked browser console and page diagnostics; no unexpected errors blocked the flow.
- **Evidence:** `test-results/e2e-033-armed-combat-effec-cbb8c-actor-for-one-ranged-attack-chromium/Falkenauge-Tiergeist-ranged-preview.png` (visually inspected); durable preview copy: `node_modules/.cache/foundry-review-runtime/falkenauge-ranged-preview.png` (ignored). The combined E2E-033/051 run passed 8/8; the isolated Tiergeist preview capture passed 1/1.
- **Cleanup:** Existing E2E-033 cleanup and recorded created document IDs.
- **Result / unverified boundary:** Passed. Preview showed Basis FK 5, armed +4, total +4, and heading `1W20+9`. The resolved roll included +4 and matched the preview; exactly one charge was consumed. The original world was untouched.

### RV-02 — Ordinary ActiveEffect summary visibility

- **Trace:** `armed-combat-effects` scenario “Ordinary effect hides the armed summary”.
- **Status:** `passed`
- **Fixture/setup:** E2E-033 creates an ordinary ActiveEffect on `Testlauf-Held` through `Actor.createEmbeddedDocuments`, tags it with a unique system flag, and confirms its default `system.ilarisArmedCombat` is `{}`. It opens the effect through the actor sheet UI. The suite removes only documents created after the recorded baseline; the unique marker lets the next run recover a leftover from interrupted execution.
- **Visible player path:** Open the effect configuration sheet and select the Ilaris modifiers tab.
- **Expected visible result:** No Bewaffneter Kampfeffekt fieldset appears.
- **Visual assertion:** Check the tab screenshot or DOM for absence of `.ilaris-armed-combat-summary`.
- **State corroboration:** Confirm the tested effect retains its original data after inspection.
- **`page.evaluate` use:** Setup, document inspection, and cleanup only.
- **Console/page errors:** E2E-033 checked browser console and page diagnostics; no unexpected errors blocked the flow.
- **Evidence:** E2E-033 DOM assertion confirmed `.ilaris-armed-combat-summary` is absent for the ordinary effect. Visually inspected `test-results/e2e-033-armed-combat-effec-df9e7-and-adjacent-bonus-controls-chromium/ordinary-effect-summary.png`: source and modifiers are visible without an armed fieldset. Durable copy: `node_modules/.cache/foundry-review-runtime/ordinary-effect-summary.png` (ignored).
- **Cleanup:** The existing E2E-033 baseline cleanup removes only newly created ActiveEffect IDs; the unique marker is used to detect and remove this fixture if a prior run was interrupted.
- **Result / unverified boundary:** Passed. The ordinary ActiveEffect configuration hid the armed summary, confirmed by DOM assertion and screenshot inspection.

### RV-03 — Pre-Effect title and disclosure order

- **Trace:** `pre-effect-item-sheet-base` scenario “Disclosure is positioned after the Pre-Effect name”.
- **Status:** `passed`
- **Fixture/setup:** Existing E2E-033 Falkenauge item sheet.
- **Visible player path:** Open the item sheet and Pre-Effects tab, focus and activate the card summary, then observe the open state.
- **Expected visible result:** The effect name appears before Öffnen/Schließen; the disclosure remains operable and state text updates after activation.
- **Visual assertion:** Inspect title/disclosure/chips order, wrapping, and clipping in a screenshot.
- **State corroboration:** Confirm opening and closing does not alter saved effect data.
- **`page.evaluate` use:** DOM order inspection only.
- **Console/page errors:** E2E-033 checked browser console and page diagnostics; no unexpected errors blocked the flow.
- **Evidence:** E2E-033 DOM assertions confirmed disclosure order and operation. Visually inspected `test-results/e2e-033-armed-combat-effec-df9e7-and-adjacent-bonus-controls-chromium/pre-effect-disclosure.png`: the name precedes `Öffnen` and the chips, with no clipping. Durable copy: `node_modules/.cache/foundry-review-runtime/pre-effect-disclosure.png` (ignored).
- **Cleanup:** Close the sheet; no document changes expected.
- **Result / unverified boundary:** Passed. Disclosure order and operation were verified by DOM assertions; screenshot inspection confirmed no clipping.

## Teardown record

- **Created IDs removed:** E2E-033 cleanup removed test-created documents.
- **Settings, targets, documents, chat, map objects, and effects restored:** Isolated clone used; the original world was untouched. E2E-033 cleanup restored test-owned state in the clone.
- **Termination/failure cleanup verified:** E2E-033 teardown completed.

## Manual confirmation

| Tester             | Verified behavior   | Result | Remaining automated or unverified boundary |
| ------------------ | ------------------- | ------ | ------------------------------------------ |
| Parent coordinator | RV-01 through RV-03 | Passed | None.                                      |

## Final assessment

- **Passed cases:** RV-01, RV-02, and RV-03.
- **Failed / blocked / not-run cases:** None.
- **Unexpected console diagnostics and disposition:** E2E-033 checked console and page diagnostics; no unexpected errors blocked the tested flows.
- **Runtime validation conclusion:** Change-specific runtime verification passed on an isolated clone. Combined E2E-033/051 passed 8/8; isolated Tiergeist preview and targeted editor screenshot runs each passed 1/1. Screenshots for RV-01 through RV-03 were visually inspected.
