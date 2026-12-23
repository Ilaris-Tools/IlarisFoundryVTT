# Runtime Verification: improve-target-selection-for-large-scenes

- **Scope:** runtime-relevant
- **Status:** complete
- **World:** isolated copy of `ilaris-e2e-world-v14363-r1`, port 30001
- **Source revision:** current worktree on `codex/explore-target-picker-scalability`

## Applicability and UI contract

The change affects the rendered combat target picker. Controls are ordered as search and filters, selected names/count, scrollable target list, then persistent action buttons. The existing self-target option, selection and targeting contracts remain available. Existing Foundry theme styles are reused; verify the rendered view and clipping. Foundry [CombatTracker](https://foundryvtt.com/api/v14/classes/foundry.applications.sidebar.tabs.CombatTracker.html), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [Token](https://foundryvtt.com/api/v14/classes/foundry.canvas.placeables.Token.html) and the [community API guide](https://foundryvtt.wiki/en/development/api) were consulted.

## Preconditions

The default test world failed its published baseline check because `HatAlles` contains user changes. It was not reset. A separate data directory under `.tmp/target-picker-runtime` uses the published world archive and the current checkout; Foundry was started with the lifecycle helper on port 30001. The test records the created token IDs and restores targets and settings.

## Cases

| Case  | Trace                                                                           | Status | Evidence / boundary                                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Crowded picker, scrolling, filtering, self, retained selection and confirmation | pass   | UI-first E2E 049, including 20 selected targets, sorting, case-insensitive search and no encounter. Screenshot reviewed at `.tmp/target-picker-visual.png`: list and footer fit, icons and names share a row. |
| RV-02 | Existing targeting, defense and spell workflows                                 | pass   | E2E 010, 011, 025, 026, 042 and the new 049 passed: 25 tests.                                                                                                                                                 |
| RV-03 | Viewed encounter, hidden combatants and player visibility                       | pass   | UI-first E2E 069 covers GM and player, unstarted combat, hidden membership, two encounters and tokens with the same actor.                                                                                    |
| RV-04 | Scene change and invalidated selection                                          | pass   | Targeted unit tests verify removed/hidden targets and a scene change cannot target the new scene. This edge case was not reproduced in the browser.                                                           |

The first E2E-010 run exposed that selected names were missing; the implementation was corrected without changing the existing assertion. E2E 049 uses a deliberately small 900×600 viewport and Foundry logs its expected minimum-resolution warning; the warning overlays the upper controls in the screenshot but footer, list and row layout were inspected. The E2E suite uses real sheet → attack → picker actions, with evaluation reserved for setup, inspection and teardown. Each test deletes its case-owned IDs and restores targets and settings. The independently reviewed implementation received PASS_WITH_NOTES.

`npm install`, the full unit suite (119 suites / 1,587 tests, ignoring unrelated `.tmp` checkouts and Playwright's `e2e` directory), five targeted picker tests, and `npm run lint` passed. The baseline drift in the original world was preserved; no world data was reset. Runtime cleanup removes only test-created tokens and encounters.
