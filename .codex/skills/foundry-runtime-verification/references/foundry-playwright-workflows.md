# Foundry and Playwright workflow patterns

## Lifecycle

- Start with `node utils/foundry-lifecycle.mjs Status --world ilaris-e2e-world-v14363-r1 --port 30000`.
- Use `PackAndRestart` after `_source/` compendium changes; use `Restart` after code/template/CSS changes needing a fresh client. The helper manages the Foundry CLI, port, lock, and readiness.
- Do not manually start or stop Foundry while the helper owns the test server.

## UI-first Playwright

- Reuse the shared Foundry fixture and find at least two nearby E2E cases before adding a new case.
- Make the player action visible: actor/item sheet → action dialog → target/option selection → action/roll → rendered result. Assert control visibility before activation.
- Use `page.evaluate` only for narrowly-scoped fixtures, inspection, or teardown. It may not cast, roll, place, submit, or otherwise replace the user action under test.
- Use predicate-based waits (`expect(...).toBeVisible`, `waitForFunction`, `waitForSelector`), not fixed waits. Retain the established AppV2 click fallback only when normal clicking demonstrably fails.
- When dialogs may already be open, capture baseline dialog IDs and identify newly opened dialogs by their actual window heading and ID. Avoid `hasText` on the whole form: hidden talent options can create false positives.
- Capture browser `console` warnings/errors and `pageerror`; fail or explicitly explain each unexpected diagnostic.

## Visual UI acceptance

- Before implementation, turn the approved OpenSpec UI acceptance contract into assertions: identify the concrete Foundry surface, the intended top-to-bottom part/section order or tab placement, and the controls/headings that must remain visible. If this is missing, return to exploration or proposal work instead of guessing from a shared template.
- Open the real surface through the player path, take a screenshot after it finishes rendering, and inspect it against the contract. Check section order, hierarchy, clipping/overflow, and accidental duplicate or displaced content. Keep the screenshot as test evidence or an attachment/output artifact.
- For a reused AppV2 base, mixin, or template partial, verify both the original and the newly sharing sheet. Reuse data preparation and event listeners, but let each concrete sheet own its template part order; a shared base must not implicitly prepend or append a section globally unless that is explicitly the contract.
- Test light and dark mode when a CSS, color, contrast, or theme-sensitive surface changed, or when the acceptance contract calls for it. Otherwise record why one theme is sufficient.
- Use stable structural locators to assert order where possible (for example, compare element indexes within the sheet); treat screenshot inspection as the final visual safeguard, not the only assertion.

## State and cleanup

- Assert published baseline fields before capturing a per-test snapshot; a snapshot of already-polluted Actor or setting state only carries the failure into later tests. Report the exact drifted field and use the dedicated-world baseline for recovery, not a newly captured dirty value.
- If the designated test world contains user-created or edited documents, preserve them. Run baseline-dependent browser cases in an isolated copy with its own system packs, and record separately any intentional migration performed in the original world through Foundry Document APIs.
- Snapshot the precise world state that a case changes. Track document IDs created by the case; never delete by broad name, type, pack, or collection scans.
- Use `try`/`finally` for cleanup on success and ordinary failure. A killed process cannot execute `finally`, so the next run must detect or recover identifiable test-owned leftovers. Restore settings, user targets, tokens, Regions/templates, Active Effects, temporary items, and chat messages; never swallow a restoration error.
- Identify embedded documents returned from a batch creation by a stable ID, flag, or unique name. Foundry does not guarantee that the return array matches the input order; a reversed result can look like a geometry or targeting flake.
- Assert exact message/document deltas where appropriate rather than loose existence checks.
- For a roll preview, compare the visible modifier rows and total with the actual rolled formula using the same active effect fixture. A charge disappearing after the roll does not prove the preview displayed or applied its bonus.
- For damage-triggered checks, assert the rule's threshold quantity separately from the health pool value written by the system. In LEP mode, remaining health-point damage and newly inflicted wounds can differ.
- When a defender chooses an outcome, verify which client receives the click. Changes to the attacker's effects must run on an authorized attacker owner, including when attacker and defender belong to different players; a single-GM E2E path cannot prove that permission boundary.
- In `updateToken` hooks, the TokenDocument can still expose its previous coordinates. For an open position preview, derive the new center from the hook's changed `x`/`y` and the documented TokenDocument center helper, then verify the rendered position after movement.
- Before treating artifact removal as quiet cleanup, check the authored effect text for every stated termination cause. Give each cause a visible runtime assertion for its damage or no-damage outcome; document cleanup alone cannot prove that behavior.
- For token-deletion cleanup, read the system-owned provenance already present in `document.flags`; do not add a flag during deletion merely to mark cleanup complete. A `Document#getFlag`/`setFlag` scope must match the manifest system id exactly, while legacy raw flag namespaces may not.

## Feature selection guide

| Change affects    | Include when applicable                                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dialogs or sheets | Visible controls, stated section/tab order, valid and invalid state, rerender/reopen behavior, rendered result, screenshot-based visual review                      |
| Compendiums       | Pack/restart, item discoverability, sheet rendering, player use of authored data                                                                                    |
| Active Effects    | Applied effect, sheet/chat visibility, modifiers, stacking/replacement, duration/charge expiry, removal                                                             |
| Regions or zones  | Visible placement preview, placement confirmation, initial occupant, enter/leave/re-entry, concurrent Regions, expiry/deletion, reload, exact Region/effect cleanup |
| Combat/maneuvers  | Attacker and defender target assignment, resistance/result path, effect/charge state, chat result                                                                   |
| Settings          | Default and non-default behavior, user-visible control, reset/restoration                                                                                           |

For a missing field in a settings dialog, capture the world's stored setting before attributing it to a source-default bug. Foundry's registered default does not merge new nested fields into an already saved world value; preserve custom entries when proposing repair. For stacking reports, record every effect's source and stacking policy before classifying an unexpected sum: an ordinary component can add correctly to a supernatural winner.

For settings that store a technical ID but display a localized name, test entering or selecting the visible name, saving, reopening, and executing the behavior. Autocomplete suggestions alone do not prove validity; an unknown free-text entry must be rejected or shown as a repairable legacy value.

## Manual verification

- A user report is valid runtime evidence only for the exact flow they observed. Record it as `user-confirmed` and list untested variants.
- Convert repeated, general lessons from feedback into this reference. Keep one-off spell, scene, token, or data details in the active change checklist.
