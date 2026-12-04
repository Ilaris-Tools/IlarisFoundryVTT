## Why

Several spells are genuine source-data variants of already implemented Pre-Effect flows, yet their compendium `_source` Items still lack the corresponding effects. Authoring the reviewed clones together exposes existing capabilities without introducing one-off runtime branches or one E2E case per spell.

## What Changes

- Add the existing `spellSphere` profile and concentration marker to _Aquasphaero_, _Archosphaero_, _Frigisphaero_, _Humosphaero_, and _Orcanosphaero_, with each spell's own damage type. This is additive source data; the normal-duration explosion is a separate dependency/change, `detonate-spell-spheres-at-duration-end`.
- Copy and review the existing `summonCreature` structure from _Krähenruf_ to _Krähenruf (Tiergeist)_ and from _Skelettarius Totenherr_ to _Tairachs Krieger_. Preserve the beta's manual corpse/activation rules.
- Author the _Magie unterdrücken_ form's existing persistent Zone and skill-scoped `-8`/`-4 per QS` profile on the nine other explicit antimagical form Items, using the target Fertigkeit named in each source; _Elementarbann_ matches its six listed Fertigkeiten. The other three forms on every Item stay explicitly manual.
- Do **not** re-author the six already complete `*faxius` source profiles or the four existing _Schutzkreis_ sources. Other walls, broader creature-summoning spells, and DH\*-buffs are not safe 1:1 clones; they remain in the family audit for separate design.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `spell-pre-effect-data`: Add reviewed source requirements for the five elemental Sphaeros and two direct summon clones.
- `antimagic-spell-modification-source-data`: Extend the _Magie unterdrücken_ source-data requirement to the other nine antimagical Items while preserving mutually exclusive forms.

## Impact

- `_source` JSON for 16 Items (5 spheres, 2 summons, 9 antimagical forms) and packed compendium output; existing spell/Zone/sphere/summon/modifier code is expected to remain unchanged.
- Existing Foundry v14 APIs exercised: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). Existing `updateActor(actor, changed, options, userId)` and `updateCombat(combat, changed, options, userId)` Hooks are exercised but not changed. Existing `foundry.utils.deepClone`, `getProperty`, and `setProperty` helpers are reused; no new utility or dependency.

## Testing Impact

- Data unit tests: assert every source's exact `spellSphere.damageType`, concentration flag, summon creature type/source/overrides and lifetime, and antimagical form group/profile/skill selector. Verify no accidental cross-family effect or loss of existing forms.
- Existing capability unit tests for sphere, creature summoning, Zone filters and Ilaris modifier selector remain regression evidence. No new E2E case per clone. Re-run the representative existing E2Es for sphere (`e2e-051`), creature summoning, and antimagical suppression after `PackAndRestart`; a GM, one casting player, and the canonical baseline world are sufficient. Reuse existing shared fixtures; no new `e2e/shared/` helper is planned.
- If any candidate proves to require new runtime behavior while authoring, stop that source entry, revise this proposal/spec, and add an ability-level E2E rather than silently weakening the rule.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is limited to clearly reusable source profiles and preserves manual beta exceptions; the two modified capabilities and exact candidate count are identified. The v14 Item/Actor/ActiveEffect/Scene/Token/Region APIs, existing Hooks, and `foundry.utils` helpers are listed. Unit and representative E2E coverage, packing, and rollback by reverting the source fields are planned. UI ordering is not applicable. Note: _Elementarbann_'s six-value selector and the exact fixed Krähenschwarm source UUID must be checked against real helper behavior/data before authoring; if either does not fit, narrow the candidate rather than inventing a runtime workaround inside this change.
