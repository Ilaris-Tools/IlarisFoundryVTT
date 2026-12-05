# Runtime verification: resistance outcome chat

**Scope:** Runtime-relevant, target-owned resistance prompts and results.

**Status:** Passed in the isolated Foundry world on port 30150.

**World:** An isolated copy of `ilaris-e2e-world-v14363-r1`, with GM and player users. The user's existing world must remain untouched.

## UI contract

The existing `.ilaris-resist-prompt` shows the source and test first, `.ilaris-resist-success` and `.ilaris-resist-failure` next, then the existing `.resist-button`. The resolved `.ilaris-resist-result` states success/failure and only confirmed outcomes; manual positioning is explicitly assigned to the GM. Whispers go to the same designated target owner and active GMs as the prompt. Test the established theme; no CSS/color change is planned. Capture rendered screenshots and inspect ordering, clipping and console diagnostics.

## Cases

| Case                          | Required evidence                                                                                                                                                                               | Status                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Fire wall failure and success | E2E-048: one KO prompt; `Nachbrennen` shown as failure, source applied only on failure, immediate accurate result, no duplicate check; owner/GM visibility and cleanup.                         | Pass: 3 cases                              |
| Aeolitus base                 | E2E-042: defense resolves before KK prompt; `Niederschmettern` is shown on failure, with no Sturm-only movement.                                                                                | Pass                                       |
| Aeolitus Sturm                | E2E-038/042: the selected form includes `Niederschmettern` and `Zurückstoßen` with manual GM movement; check actual state and result without auto-moving the Token.                             | Pass                                       |
| Duplicate and mixed outcomes  | Unit tests cover duplicate GM queries, permission denial, custom labels, invalid/unknown branches, partial failure and Foundry-vetoed conditions. Browser tests exercise GM and player routing. | Pass; race and partial failure unit-tested |

The focused resistance, elemental and zone suites passed 110 tests. Before the fixes, focused regressions reproduced missing outcome text, duplicate side-effect application after a partial failure, duplicate application when result-message creation failed, and an unconfirmed marker presented without qualification. The implementation retains completed-event guards after an error once mutation may have started, informs the GM to inspect the result manually, and marks generic application results for review when the underlying effect creation does not confirm success.

Snapshot and restore exact settings, Tokens, Regions, effects, items and chat messages using the existing E2E fixtures. The code/template changes require a lifecycle `Restart` before browser tests. No compendium `_source/` was changed. Prompt creation uses a Handlebars template (automatic escaping); the GM-side query reads the authorized original ChatMessage payload instead of trusting effect data from a client.

After the final code changes and isolated restart, all three E2E-048 cases and four selected E2E-038/042 Aeolitus cases passed. Prompt screenshots are in `.tmp/e2e-261120-review-apply/results-048-final`; `flame-result.png` and `aeolitus-result.png` capture the result messages. The fire-wall prompt and resulting chat were inspected; test fixtures restore their own settings and documents. The result screenshots include the open resistance dialog, which partially overlaps the sidebar; visible text and event assertions are also checked directly by Playwright. The complete unit suite passed 109 suites / 1,505 tests; lint passed.

API audit: Foundry v14 [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [renderChatMessageHTML](https://foundryvtt.com/api/v14/functions/hookEvents.renderChatMessageHTML.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [foundry.utils.escapeHTML](https://foundryvtt.com/api/v14/functions/foundry.utils.escapeHTML.html) and the [community utilities guide](https://foundryvtt.wiki/en/development/api/utils). Existing messages are selected by event ID; no data migration is needed.
