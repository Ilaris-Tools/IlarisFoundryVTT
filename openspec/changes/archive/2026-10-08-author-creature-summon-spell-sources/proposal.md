## Why

The existing `summonCreature` flow can select a creature Actor and create its token, but fourteen summoning spell sources still have no Pre-Effect that invokes it. Players must therefore handle even the basic summon manually.

## What Changes

- Add `summonCreature` Pre-Effects to six _Herbeirufung_ and five elemental _Macht des/der_ sources with the existing broad `elementar` creature type. Players choose an Actor of the spell's element in the existing selector; the system does not add an element filter.
- Add the same base summon profile to _Invocatio_ and _Macht der Ungeformten_ with `daemon`, and to _Totes handle!_ with `untot`. Each source keeps its existing German rule text. These are additive source-data changes; no existing functionality is removed.
- Keep corpse/material adjudication, binding, domination, delayed readiness, and other additional rules manual. _Staub wandle!_, _Stein wandle!_, and _Chimaeroform_ remain outside this source-data pass because the configured creature compendium has no clearly matching sand-golem or chimera Actor or safe creature type. Their source choice is a separate decision.
- Preserve the existing summon runtime's creature-specific difficulty and cost behavior. Creature Actors in the current pack omit those numeric fields and therefore use its documented fallback of 12; this change does not claim to automate the spell text's tiered elemental costs or difficulties.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-pre-effect-data`: The fourteen eligible summon spell sources invoke the existing creature-summoning behavior with their reviewed allowed creature type and permanent lifetime.

## Impact

- Edit fourteen spell Items under `comp_packs/zauberspruche-und-rituale/_source/`; update their source-data unit test and a representative creature-summoning E2E case. No JavaScript, template, setting, or migration change is planned.
- The existing flow reads [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sources from a [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html), resolves a creature [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), creates an unlinked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) in a [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), and uses `foundry.utils.deepClone`, `foundry.utils.diffObject`, and `foundry.utils.randomID`. This source-only change adds no Hook listener and changes no Hook signature.

## Testing Impact

- Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with a table-driven check of all fourteen source Items, the exact type lists, and the absence of a spell-specific element filter or unintended extra Pre-Effects. Preserve the existing creature-summon source assertions.
- Extend `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` with one representative cast from the packed _Herbeirufung des Feuers_ source. Use the GM, a test Actor and Token, and the configured `Ilaris.kreaturen` pack; choose a Fire elemental explicitly through the visible selectors, cast, inspect the unlinked summoned Token, and clean up created IDs. Re-run the existing E2E-035 cases as regression coverage; shared fixtures are already available under `e2e/shared/`.
- After editing `_source/`, run `npm run pack-all` through `PackAndRestart` before E2E. Run `npm test`, `npm run lint`, OpenSpec validation, and the required Foundry runtime verification.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Fourteen source Items with a valid current creature-type selector. Three creation spells with no safe current Actor/type mapping are explicitly deferred rather than assigned unrelated creatures. The change is additive.
- **Affected requirements:** One delta under `spell-pre-effect-data` covers source configuration; the existing `creature-summoning` runtime requirement remains unchanged.
- **API evidence:** The Foundry v14 Item, CompendiumCollection, Actor, TokenDocument, Scene, and utility documentation is linked above. No new Hook is used. Exact method signatures and the community wiki helper guidance are checked again in apply tasks.
- **Testing impact:** The source-data unit test and representative E2E path above cover the edited data and player-visible summon. Existing E2E-035 cases remain regression evidence.
- **Migration/rollback:** No migration. Rollback removes the fourteen added `preEffects` payloads and repacks the spell compendium.
- **UI ordering:** Not applicable; the existing summon selectors and spell sheets remain unchanged. The E2E test uses the current type selector followed by the Actor selector.
- **Notes:** Existing creature-profile fallback values and manual material/binding/readiness rules remain explicit boundaries of this source-only change.
