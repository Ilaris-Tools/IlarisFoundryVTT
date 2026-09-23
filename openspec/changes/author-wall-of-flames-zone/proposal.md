## Why

_Wand aus Flammen_ has only a one-time damage approximation although rectangle Regions and traversal already exist.

## What Changes

- Add source-defined Mächtige-Magie geometry scaling for persistent zones.
- Author the rectangular, persistent traversal-damage profile and KO-12 proximity/Nachbrennen interaction for _Wand aus Flammen_.

## Capabilities

### New Capabilities

- `scalable-zone-spells`: Zone dimensions and non-damage elemental triggers resolved from source data.

### Modified Capabilities

- `zone-target-filters`: No requirement change; compatible with its zone lifecycle boundary.

## Impact

Touches [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), zone profile/lifecycle, target-owned resist prompts, damage-type behavior, compendium data, zone tests, and a new Wall E2E. No movement prevention or migration.

## Testing Impact

Unit-test geometry materialization and trigger separation; E2E a rotated wall traversal and failed KO-12 prompt in the local Scene/Combat world.

## Proposal Self-Review

**Decision: PASS** — The change stays inside persistent zone mechanics; it neither moves Tokens nor adds generic concentration. API surface, rollback, tests, and existing UI ordering are explicit.
