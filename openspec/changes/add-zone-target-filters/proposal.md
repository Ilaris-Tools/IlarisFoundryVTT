## Why

Zones currently affect every contained target. _Pandämonium_ must exclude Actors with _Unheilig_; type-based Schutzkreise need the same reusable eligibility boundary.

## What Changes

- Add declarative zone target filters for embedded Item names and `system.kreaturentyp` string comparison.
- Author _Pandämonium_'s _Unheilig_ exclusion and the type-only parts of reviewed Schutzkreise.
- Do not invent a Beschwörungsschwierigkeit field or automate Bannkreis pulling/immunity.

## Capabilities

### New Capabilities

- `zone-target-filters`: Declarative target eligibility for zone effects and movement notices.

### Modified Capabilities

_None._

## Impact

Touches Region containment through [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), Actor embedded Items, zone lifecycle/profile data, source packs, zone unit tests, E2E-041, and new protection-circle coverage. No migration; source data remains additive.

## Testing Impact

Test every dispatch path (passive, traverse, movement resistance) excludes ineligible targets; use the local Scene/Combat E2E world.

## Proposal Self-Review

**Decision: PASS** — Explicitly limited to structured type/item data; no geometry rewrite, token movement, summoning threshold, or Bannkreis automation. API, tests, rollback, and no UI ordering impact are accounted for.
