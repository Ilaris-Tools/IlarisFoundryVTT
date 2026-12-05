## Why

Ballistic zone effects can request resistance before their target has defended. The user's observed behavior is supported by source inspection; actual reproduction and validation are required during implementation.

## What Changes

Resolve the initial ballistic zone attack per geometrically affected target, then request resistance and apply effects only for targets hit or not defending. Reuse existing ballistic resolution and preserve independent legitimate triggers.

## Capabilities

### New Capabilities

- `resolve-ballistic-zone-defense-before-effects`: Correct and verify the behavior described above.

### Modified Capabilities

None; existing requirements remain binding and the new capability clarifies this regression.

## Impact

Ballistic attack handling, region target resolution and Aeolitus spell forms. Foundry [Region](https://foundryvtt.com/api/classes/foundry.documents.RegionDocument.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html). Check existing helpers and the v14 API before implementation; do not introduce an undocumented workaround. No migration is anticipated unless source-data investigation establishes a need.

## Testing Impact

Unit: target and defense ordering, multi-target deduplication; E2E: extend e2e-038 and e2e-042 with genuine visible defense success/failure and resistance counts. Use isolated Foundry worlds, preserve existing regression assertions, and inspect unexpected console errors. If source compendium data changes, pack and restart before E2E.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope and affected behavior are described above; existing rules and related specs remain applicable. API entry points are linked, and implementation must verify exact v14 signatures and community helpers. Unit and real multi-client/runtime verification are planned. No migration or rollback beyond reverting the change is assumed; review compendium/world data implications if discovered. UI ordering is not applicable unless the design describes a visible presentation. Observed symptoms are distinguished from causes pending runtime reproduction.
