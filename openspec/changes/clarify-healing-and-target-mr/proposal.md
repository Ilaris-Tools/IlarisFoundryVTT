## Why

Healing chat calls both Wunden and Erschöpfung “Einschränkungen,” while the target-MR dialog shows a calculation without making the target ownership clear. Both messages obscure values the system already knows.

## What Changes

- **Modifies existing behavior:** Use the healing damage type's target pool to say “Wunde/Wunden” or “Erschöpfung” in chat, with correct singular/plural and LEP-mode wording.
- **Modifies existing behavior:** Show the final target value as “Magieresistenz des Ziels: N” in the resolved spell dialog. Retain any detailed calculation only in an optional detail view, if useful.
- Keep the numerical healing and MR calculations unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `combat`: Pool-specific healing feedback.
- `target-magic-resistance`: Target-owned final-value presentation.

## Impact

The shared damage/healing chat helper and supernatural dialog template change. Foundry APIs touched: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), and [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html). Hook events: none added or changed. No new `foundry.utils` helper is expected; use the existing damage-type behavior resolver.

## Testing Impact

Unit scenarios: wound versus exhaustion noun, singular/plural, LEP mode, and no change in numerical outcomes. E2E: extend `e2e-030` to assert pool-specific chat text and `e2e-039` to assert the final target-MR label without leaking the component breakdown. World: `ilaris-e2e-world-v14363-r1`, GM and target player; reuse existing chat and dialog fixtures from `e2e/shared`.

## Proposal Self-Review

Decision: **PASS**. Scope covers C05 and C07 presentation only; combat and MR deltas leave numeric rules unchanged. Actor/ChatMessage API evidence is linked and no Hooks change. Unit/E2E tasks constrain both wording and calculations. No stored-data migration is required; rollback restores prior formatter/template. UI order keeps MR after target selection and before maneuvers, with the final target value shown by default.
