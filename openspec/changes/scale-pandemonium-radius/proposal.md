## Why

_Pandämonium_ already uses the scalable Zone geometry, but its compendium source omits the rule-text increase of four Schritt radius per QS Mächtige Magie. Damage scales correctly while the affected area stays at two Schritt.

## What Changes

- Add `system.zone.scaling.distancePerQs: 4` to the _Pandämonium_ `_source` Item. This is an additive source-data correction; no generic Zone logic, movement behavior, or _Unheilig_ handling changes.
- Retain the two-Schritt base radius and existing damage, duration, target filter, and GE-16 movement profile.
- Correct legacy wording in the Pandämonium spec that still calls the already-authored _Unheilig_ filter manual; this does not change its implementation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pandemonium-zone-spell`: Require its authored radius to grow by four Schritt per Mächtige-Magie QS and align the existing target-filter description with current behavior.

## Impact

- Compendium: `comp_packs/zauberspruche-und-rituale/_source/Pand_monium_veNTD1rnQURhqGjs.json`, then regenerated pack output.
- Existing generic code: `scripts/combat/zones/zone-profile.js` and Zone creation in `scripts/combat/zones/zone-lifecycle.js`; no JavaScript change expected.
- Foundry v14 API already used by this path: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), and `Scene.createEmbeddedDocuments` (documented on Scene). No new Hooks. Existing `foundry.utils.deepClone` is reused by Zone profile normalization; no new utility is introduced.

## Testing Impact

- Extend `supported-spell-data.spec.js` to assert the Pandämonium source scaling and preserve the rest of its profile. Existing `zone-profile.spec.js` already tests generic geometry scaling; add a Pandämonium-specific materialization assertion if current source coverage does not establish the resulting radius.
- No new E2E case is needed for this source-only use of an already-tested scaling capability. Re-run an existing Zone E2E after `PackAndRestart`; one GM and the normal baseline world suffice, with no additional player or shared helper.
- Existing E2E cases are not expected to change other than the measured radius when Mächtige Magie is selected.

## Proposal Self-Review

Decision: **PASS**. Scope is one compendium field plus accurate specification wording; the affected `pandemonium-zone-spell` requirements and unchanged _Unheilig_/movement behavior are explicit. The v14 Item/Scene/Region API surface and existing `deepClone` use are identified above. Unit plus existing Zone E2E regression, pack/restart, and rollback by reverting the one source field are specified. There is no UI ordering change (not applicable).
