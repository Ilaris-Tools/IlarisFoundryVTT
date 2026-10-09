## Why

The zone administration window repeats its title, displays `N Mitglied(er)` and renders malformed-zone warnings as unstructured paragraphs. [Review E1–E4](../../../docs/develop/ui-review/index.md) records the cleanup; this area has no dedicated HTML mockup.

## What Changes

- Modify the existing window to avoid the duplicate title, use grammatical singular/plural member labels, and render malformed-zone warnings as a semantic list.
- Preserve the existing empty state, region actions, GM restrictions and current Foundry color styling. No new workflow or data shape.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `zone-administration`: Add concise administration-window presentation requirements.

## Impact

`scripts/combat/zones/zone-administration-dialog.js` and `scripts/combat/templates/zone-administration.hbs`. Foundry API: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). No new Hook or required utility.

## Testing Impact

Unit: extend `scripts/combat/zones/_spec/zone-administration-dialog.spec.js` for zero/one/multiple members and warning context. E2E: extend `e2e-040-zone-administration` to check one title, warning list and working zone action. One GM and a scene with valid/malformed zones in `ilaris-e2e-world-v14363-r1`; restore scene state. Reuse its zone fixture.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Window text/semantics only; the color-weight finding E2 remains deferred.
- **Affected requirements:** Adds a presentation requirement to `zone-administration`.
- **API evidence:** Existing AppV2 action/Scene use inspected; apply checks official v14 pages and wiki helpers.
- **Testing impact:** Existing zone actions remain E2E assertions.
- **Migration/rollback:** No migration; revert template/context together.
- **UI ordering:** Keep scene context before toolbar, warning list before valid-zone list. Review section E is the acceptance reference because no mockup exists.
