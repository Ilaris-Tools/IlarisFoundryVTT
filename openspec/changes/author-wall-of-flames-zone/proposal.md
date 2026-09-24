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

**Decision: PASS_WITH_NOTES**

- **Scope:** This authors one persistent rectangular spell and the small reusable
  scaling/entry-trigger support it demonstrably needs. It does not introduce
  token blocking, forced movement, or the broader concentration lifecycle.
- **Affected requirements:** `scalable-zone-spells` defines the geometry and
  separated trigger requirements; it deliberately relies on the elemental-side-
  effects change for the common _Nachbrennen_ resolution.
- **API evidence:** Existing Region/Token containment and zone lifecycle APIs
  are sufficient; no undocumented canvas manipulation is proposed.
- **Testing impact:** Scaled geometry, rotation, crossing damage, and the
  non-damage KO-12 branch require isolated unit tests plus a Scene/Combat E2E.
- **Migration and rollback:** Source and profile fields are additive. Repacking
  and reverting the profile/resolver restores the prior approximation.
- **UI ordering:** Existing zone placement and target-owned prompt ordering are
  preserved; no new sheet or dialog sequence is introduced.

**Note:** Apply `add-elemental-side-effects` before relying on the authored
_Nachbrennen_ outcome; this change owns the trigger but not a second fire-effect
implementation.
