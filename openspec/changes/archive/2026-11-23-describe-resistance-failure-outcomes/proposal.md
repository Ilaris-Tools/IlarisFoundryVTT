## Why

Resistance prompts currently say what happens on success but do not describe failure. A player entering _Wand aus Flammen_ cannot see that the KO test prevents Nachbrennen; the _Aeolitus_ prompt similarly omits Niederschmettern and any table-managed consequence of the chosen form. Some existing success messages also do not account for explicitly configured success outcomes.

## What Changes

- Modify the existing resistance chat prompt to describe the configured success and failure outcomes in clear German, using the same effective, selected Pre-Effect data that will resolve the test.
- Derive descriptions from supported condition, damage, marker, modifier, elemental side-effect and explicit outcome payloads; use configured world side-effect labels, not hardcoded spell names or assumptions. Identify manual portions explicitly when represented in the actual payload.
- Make the resolved result and applied consequences understandable in chat, including manual GM decisions, without double-posting on duplicate button handling or claiming an effect was applied if it failed.
- Preserve existing resistance difficulty, user routing, selected spell forms, outcome processing, and other automation; this modifies existing chat presentation and adds result feedback, with no data migration or removed functionality.

## Capabilities

### New Capabilities

- `resistance-outcome-chat`: Describe and report configured resistance outcomes accurately to their intended recipients.

### Modified Capabilities

None.

## Impact

The shared `scripts/effects/pre-effects/resist-handler.js` flow and its chat presentation, existing elemental-side-effect definitions and localized condition labels, plus tests. Use the documented [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [`renderChatMessageHTML`](https://foundryvtt.com/api/v14/functions/hookEvents.renderChatMessageHTML.html) hook already used by resistance prompts, with `foundry.utils.escapeHTML` for untrusted labels. Verify the actual API signatures and `foundry.utils` behavior before implementation. No compendium source changes are anticipated; if the investigation requires them, the implementation tasks must include `npm run pack-all` and the lifecycle `PackAndRestart` before E2E.

## Testing Impact

Extend `scripts/effects/pre-effects/_spec/resist-handler.spec.js` to cover failure and explicit success precedence, selected forms, dynamically configured and unknown side-effect IDs, escaped labels, GM-only/manual consequences, duplicate handling and failed application. Inspect existing assertions before changing them. Extend E2E-048 (_Wand aus Flammen_) and the existing Aeolitus UI case with GM and player clients in an isolated Foundry baseline, asserting visible prompt/result text, actual outcomes and unchanged routing/cleanup. Add distinct tests for base Aeolitus and _Sturm_, as the latter's displacement is table-managed. Capture rendered chat screenshots and diagnostics; reuse existing world/session fixtures rather than a parallel resistance implementation.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is shared resistance communication rather than new spell rules. Requirements cover explicit success/failure precedence, inherited or diminished outcomes, configured effects, absent or unknown data, and user visibility without changing resolution. The Foundry classes, hook and escaping helper are linked and must be verified during implementation; a shared outcome-summary helper should be reused where practical. Existing tests remain regression evidence and meaningful UI-first E2E coverage is required. No persistent data format changes or automatic migration are intended; rollback removes presentation only. UI ordering: source/test heading, success and failure consequences, then the existing resistance button; final reporting follows the resolved action. Fully automatic claims must not include table-managed displacement or effects whose application failed.
