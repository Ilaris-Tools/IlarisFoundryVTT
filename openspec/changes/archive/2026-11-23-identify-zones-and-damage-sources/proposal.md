## Why

Players cannot easily identify permanent zones or tell which wall caused damage. The user's observed behavior is supported by source inspection; actual reproduction and validation are required during implementation.

## What Changes

Expose each visible Ilaris zone's meaningful source and effect summary in a discoverable map interaction and include the actual source in damage messages, without disrupting normal token actions or leaking hidden information.

## Capabilities

### New Capabilities

- `identify-zones-and-damage-sources`: Correct and verify the behavior described above.

### Modified Capabilities

None; existing requirements remain binding and the new capability clarifies this regression.

## Impact

Zone rendering, tooltip and damage/chat pipeline including remote owner routing. Foundry [Region](https://foundryvtt.com/api/classes/foundry.documents.RegionDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html). Check existing helpers and the v14 API before implementation; do not introduce an undocumented workaround. No migration is anticipated unless source-data investigation establishes a need.

## Testing Impact

Unit: escaping and damage source propagation including socket routing; E2E: GM and player see permitted zone information and distinct wall-source damage messages. Use isolated Foundry worlds, preserve existing regression assertions, and inspect unexpected console errors. If source compendium data changes, pack and restart before E2E.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope and affected behavior are described above; existing rules and related specs remain applicable. API entry points are linked, and implementation must verify exact v14 signatures and community helpers. Unit and real multi-client/runtime verification are planned. Existing generic zones require a provenance fallback, without a destructive migration; rollback is reverting the change. UI ordering: source name precedes effect summary, and the existing damage result remains visible, as specified in the design. Observed symptoms are distinguished from causes pending runtime reproduction.
