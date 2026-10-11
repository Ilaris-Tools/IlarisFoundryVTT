# Runtime Verification: refine-zone-profile-editor

**Scope:** runtime-relevant
**Status:** complete — runtime, visual and global validation passed
**World:** ilaris-e2e-world-v14363-r1
**Server:** http://127.0.0.1:30000
**Source revision:** current working tree

## Applicability and traceability

Base and structured-form zones now expose applicable controls only. Requirement scenarios Shape changes, Lifecycle and duration source change, Movement resistance is enabled, and Labels and help are clear map to E2E-038 `zone authoring reveals applicable fields and preserves inactive alternatives`. Existing E2E-038/047/048 cover zone behavior regressions.

## Environment and API evidence

The final parent-coordinated batch followed Restart through `utils/foundry-lifecycle.mjs`. The published baseline was asserted. The authoring case creates one exact-ID temporary Item: base cone angle 60, alternate width 3, fixed duration 7/MU; form angle 45, alternate width 2/KL. Resistance initially has no stored difficulty. No compendium source changed.

References: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [AppV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [utilities](https://foundryvtt.com/api/v14/modules/foundry.utils.html), [wiki](https://foundryvtt.wiki/en/development/api). Existing normalized difficulty 12 is retained. Core data-sync disclosure state is reused.

## UI acceptance contract and visual evidence

Reference mockup 03 and acceptance criteria section 3. Form und Größe precedes Platzierung, lifecycle/duration, Auslöser and Bewegungswiderstand. Cone angle is shown only for cones, wall width only for rectangles; instant zones have no duration controls. Fixed rounds and caster attribute are exclusive. Resistance fields require enabled resistance, with initial difficulty 12. German labels/hints are visible, attribute selects have one empty option, and bounded rows use existing colors.

The parent inspected the real screenshot against this contract. Reviewed copy: `docs/develop/ui-review/implemented/zone-profile-editor.png`. Original: `test-results/ui-authoring-final/e2e-038-spell-zone-lifecyc-b4e93-erves-inactive-alternatives-chromium/zone-profile-editor.png`. Additional form-zone evidence: `test-results/ui-authoring-final/e2e-038-spell-zone-lifecyc-b4e93-erves-inactive-alternatives-chromium/structured-zone-profile-editor.png`. Default-width containment is asserted automatically.

## RV-01 — Base/form controls retain inactive values: pass

Visible path: Items directory → disposable Item → cone/rectangle → instant/persistent → fixed/attribute/fixed → enable resistance → difficulty 17 → disable/re-enable → structured form shape/source edits → reopen → return to cone.

Applicable controls appear alone. Alternate width 3/angle 60, fixed duration 7/MU and nested width 2/KL survive. Default difficulty 12 becomes 17 and survives toggling. The form section stays open after shape/source submissions and its controls remain visible. Exact saved zone data corroborates inactive-value retention. page.evaluate supports fixture setup, state/geometry inspection and cleanup; selectors and edits use the visible UI.

## RV-02 — Existing zone behavior: pass

All existing E2E-038, E2E-047-zone-target-filters and E2E-048-wall-of-flames-zone cases passed. Passive target application, leave/reentry, reconciliation idempotence, per-Region deletion and expiry passed in isolation (1/1) and in the full 33-case batch. The fixture additionally proves unrelated occupants retain their membership and unchanged Region-owned effect IDs during the target's leave/reentry.

## Diagnostics and teardown

E2E-038 collects warnings/errors/page errors. Only warnings enter the exact shared classifier after removal of the warning prefix. It accepts the exact missing Waffeneigenschaft Test baseline message and numeric ActiveEffect mode warning with item-target-effects.js:204/205 evidence. Accepted diagnostics are attached; unknown warnings, errors, page errors and all deprecated MeasuredTemplate diagnostics remain failures. The final batch reported no unexpected diagnostics.

The authoring Item was closed/deleted by exact ID in finally and absence asserted. Scene cleanup deletes only flagged fixture Region IDs, waits until their owned passive effects disappear from extant Actor/Token Actors, then removes flagged Tokens/Combats. This preserves synthetic Actor parent Tokens during asynchronous deleteRegion cleanup. Dice source, settings, chat and canonical baseline teardown completed without cleanup failures.

## Corrections and test integrity

Core disclosure keys fix the form collapsing after submission. Existing Aeolitus/E2E-044 expectations intentionally assert instant base/new zones have no duration controls; the persistent Langer Atem KO fields and retained default remaining value 1 after switching lifecycle are still asserted.

Initial passive fixture cleanup raced synthetic Actor deletion; condition-driven effect cleanup resolved that error. Concrete state JSON at `test-results/ui-passive-zone-state/e2e-038-spell-zone-lifecyc-18bf0-olates-passive-Zone-effects-chromium/passive-zone-failure-state.json` proved the target moved outside both Regions and lost its effects, while a different baseline Token correctly remained inside. The old whole-membership-empty expectation was invalid. The fixture now captures baseline occupants excluding its target, checks exact baseline membership on leave and baseline-plus-target on reentry, and asserts unrelated effect identity is unchanged. No production zone bug was found. Diagnostic listeners/file emission were removed after diagnosis; fixed sleeps and duplicate direct membership dispatch were replaced by observed-state waits.

## Final assessment

Focused item-sheet units passed: four suites, 61 tests, including contextual flags/defaults, inherited modes, omitted inactive payload retention and explicit clear semantics.

The parent ran `npm run test:e2e -- e2e-027-pre-effect-sheet-config e2e-038-spell-zone-lifecycle e2e-044-edit-sheet-information-architecture e2e-047-zone-target-filters e2e-048-wall-of-flames-zone --max-failures=1 --output=test-results/ui-authoring-final`: **33/33 passed in 4.6 minutes** after Restart. Visual acceptance passed. The final full unit suite passed 1,127/1,127 tests, lint passed, and the diff passed whitespace review.
