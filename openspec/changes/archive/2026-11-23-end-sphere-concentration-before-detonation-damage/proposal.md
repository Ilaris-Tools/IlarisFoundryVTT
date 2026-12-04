## Why

Concentration remains active during a sphere's own explosion. The user's observed behavior is supported by source inspection; actual reproduction and validation are required during implementation.

## What Changes

Finish the detonating application before damage can prompt for it, while preserving concentration checks for any other still-active application and all ordinary damage.

## Capabilities

### New Capabilities

- `end-sphere-concentration-before-detonation-damage`: Correct and verify the behavior described above.

### Modified Capabilities

None; existing requirements remain binding and the new capability clarifies this regression.

## Impact

Concentration lifecycle and detonation. Foundry [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html). Check existing helpers and the v14 API before implementation; do not introduce an undocumented workaround. No migration is anticipated unless source-data investigation establishes a need.

## Testing Impact

Unit: concentration provenance and damage ordering; E2E: extend e2e-051 with caster in blast, with and without another active application. Use isolated Foundry worlds, preserve existing regression assertions, and inspect unexpected console errors. If source compendium data changes, pack and restart before E2E.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope and affected behavior are described above; existing rules and related specs remain applicable. API entry points are linked, and implementation must verify exact v14 signatures and community helpers. Unit and real multi-client/runtime verification are planned. No migration or rollback beyond reverting the change is assumed; review compendium/world data implications if discovered. UI ordering is not applicable unless the design describes a visible presentation. Observed symptoms are distinguished from causes pending runtime reproduction.
