## Why

The three remaining creation spells do not invoke the existing creature-summoning Pre-Effect. Their rule text already identifies the creature families: two create Golems and one creates a Chimera. Authoring those type values completes the spell-source mapping without changing the generic summon runtime.

## What Changes

- Add one base `summonCreature` Pre-Effect to _Staub wandle!_ and _Stein wandle!_ with allowed type `golem` and to _Chimaeroform Hybridgestalt_ with allowed type `chimaere`.
- Use the existing permanent-token profile and preserve the German rule text. Material, creature-specific difficulty/cost, bound resource cost, binding, and one-hour readiness remain player/GM-managed.
- Leave existing creature Actors classified as they are. `Alter Golem` is currently `mythen`; `Weißer Hetzer` is currently `daimonid`. Reclassification would change existing selectors and target filters, notably _Schutzkreis gegen Daimonide_. A configured creature pack needs an Actor with the matching new type before either new picker has an option.
- Update the two pre-effect coverage overviews to distinguish authored spell types from available creature Actors. This is additive spell-source data; no existing behavior is removed or migrated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-pre-effect-data`: The three creation spell sources declare the reviewed `golem` or `chimaere` summon type through the existing profile.

## Impact

- Edit three spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `_source/` files and the relevant source-data test and coverage documents. The existing selector reads matching creature [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) entries from a configured [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), and a successful selection creates an unlinked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) in a [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html). This source-only change adds no Hook event or JavaScript API call and continues using the runtime's `foundry.utils.deepClone`, `diffObject`, and `randomID` helpers.
- No schema, template, setting, asset, Actor compendium, or migration change is planned. The existing creature `kreaturentyp` field is an unrestricted string, so these values do not require a central enum.

## Testing Impact

- Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with the three exact Items and payloads, preserving rule text and the established base summon defaults. Confirm `Alter Golem` and `Weißer Hetzer` retain their existing types.
- Extend `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` with a representative packed-source picker check for `golem` and `chimaere`. In the current configured pack both selectors are expected to have no matching Actor and show the existing warning; the case must not claim a successful summon. Existing E2E-035 casts remain regression coverage for the generic runtime.
- Run `npm install` before builds/tests, `npm test`, `npm run lint`, `PackAndRestart` (which runs `npm run pack-all`) after `_source/` edits, the required E2E tests, and strict OpenSpec validation in the dedicated GM world `ilaris-e2e-world-v14363-r1`.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Three spell Items receive type-only summon profiles. Existing creature Actors remain classified as published; the current pack therefore has no matching `golem` or `chimaere` Actor. This is an explicit functional boundary, not an assertion that these spells can immediately produce a token.
- **Affected requirements:** The new delta belongs to `spell-pre-effect-data`. The existing `creature-summoning` requirement already specifies empty/disabled picker behavior when no Actor matches and remains unchanged.
- **API evidence:** Linked Foundry v14 Item, Actor, CompendiumCollection, Scene, and TokenDocument pages cover the reused path. No Hook event is added. Apply tasks recheck exact APIs and the community wiki guidance for `foundry.utils.*`.
- **Testing impact:** A source-data unit test checks all three payloads; a player-visible E2E case checks the packed empty-picker boundary. Existing E2E-035 cases guard the summon runtime.
- **Migration/rollback:** No migration. Rollback removes the three added `preEffects` payloads and repacks the spell compendium.
- **UI ordering:** Not applicable; the existing type selector, Actor selector, and warning retain their current order.
- **Notes:** A later decision may classify a Golem or Chimera Actor or add a new one. Reclassifying `Weißer Hetzer` would change its daimonid filter eligibility and must be handled explicitly, rather than as part of this source-only pass.
