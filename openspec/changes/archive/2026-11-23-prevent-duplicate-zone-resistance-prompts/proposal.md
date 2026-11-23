## Why

The same zone movement can reach the GM through more than one client. The user's observed behavior is supported by source inspection; actual reproduction and validation are required during implementation.

## What Changes

Deduplicate only the same logical movement and configured trigger for the same region, token and pre-effect, including after asynchronous handling completes. Preserve distinct later movements and trigger categories.

## Capabilities

### New Capabilities

- `prevent-duplicate-zone-resistance-prompts`: Correct and verify the behavior described above.

### Modified Capabilities

None; existing requirements remain binding and the new capability clarifies this regression.

## Impact

Zone lifecycle and multi-client delivery. Foundry [moveToken hook](https://foundryvtt.com/api/v14/functions/hookEvents.moveToken.html), [Region](https://foundryvtt.com/api/classes/foundry.documents.RegionDocument.html). Check existing helpers and the v14 API before implementation; do not introduce an undocumented workaround. No migration is anticipated unless source-data investigation establishes a need.

## Testing Impact

Unit: event identity and completed/in-flight deduplication; E2E: player and GM connected, Pandämonium movement inside, exit and entry with exact prompt counts. Use isolated Foundry worlds, preserve existing regression assertions, and inspect unexpected console errors. If source compendium data changes, pack and restart before E2E.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope and affected behavior are described above; existing rules and related specs remain applicable. API entry points are linked, and implementation must verify exact v14 signatures and community helpers. Unit and real multi-client/runtime verification are planned. No migration or rollback beyond reverting the change is assumed; review compendium/world data implications if discovered. UI ordering is not applicable unless the design describes a visible presentation. Observed symptoms are distinguished from causes pending runtime reproduction.
