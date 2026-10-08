## Context

The existing `summonCreature` Pre-Effect opens a creature selector, resolves an Actor from `Ilaris.kreaturen`, and creates an unlinked Scene token. Several summon spells still contain rule text only. The creature pack currently groups elemental Actors under `system.kreaturentyp: "elementar"`; it has no element-specific selector field or reliable sand-golem/chimera counterpart.

## Goals / Non-Goals

**Goals:**

- Author one base summon Pre-Effect on each of the fourteen source Items identified in the proposal.
- Reuse the current creature-type selector and preserve each spell's German rule text.
- Verify source data and one player-visible elemental cast.

**Non-Goals:**

- Element filtering, new creature Actors, or a new summon runtime.
- Automatic spell-specific material, binding, domination, readiness, tiered difficulty, or resource-cost rules.
- Assigning an unrelated Actor or broad `mythen` type to the three unresolved creation spells.

## Decisions

1. **Use the current base summon payload.** Each source gets one non-instant, zero-duration Pre-Effect with empty `changes`/`ilarisModifiers`, enabled `summonCreature`, and the existing disabled bound-resource/domination defaults. This matches the reviewed _Skelettarius Totenherr_ profile. An item-specific implementation branch would duplicate runtime behavior and is unnecessary.
2. **Select by broad existing creature type.** The eleven elemental spells use `elementar`, _Invocatio_ and _Macht der Ungeformten_ use `daemon`, and _Totes handle!_ uses `untot`. The player selects a creature of the correct element from the visible Actor list. An element-specific restriction would require a new Actor classification and picker behavior, outside this data change.
3. **Leave the summon lifetime unmanaged.** These spells create an Actor token rather than a timed spell effect. _Totes handle!_ lasts until its binding is released, which remains a manual removal decision. The zero `baseDuration` and absence of `lifetime: "timed"` use the existing permanent-token path.
4. **Defer the three unresolvable sources.** _Staub wandle!_, _Stein wandle!_, and _Chimaeroform_ have no safe current Actor/type mapping. Choosing `mythen` would admit unrelated creatures. Their source data needs a separate creature decision.

## API Surface

- Used classes: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) source data, [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) lookup, creature [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html) embedded [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) creation through the existing runtime. The change adds no API call or class extension.
- Hook events: none added, listened to, or triggered by this source-data change.
- Existing runtime helpers: `foundry.utils.deepClone`, `foundry.utils.diffObject`, and `foundry.utils.randomID`; no new helper is proposed. Check the [community API wiki](https://foundryvtt.wiki/en/development/api) and the linked Foundry v14 pages during apply.

## Testing Strategy

- Unit Tests: extend the source-data regression table to assert all fourteen exact Items, one summon profile each, their precise allowed creature type, and absence of extra element filters or effects. Write the expectation before editing source JSON so it fails for the missing data.
- E2E Tests: cast packed _Herbeirufung des Feuers_ through the existing dialog, explicitly choose a Fire elemental Actor, then verify the created unlinked token and provenance. Run existing creature-summoning cases for regression coverage. Clean up only IDs created by the test.
- Run `npm install` before tests/builds, `npm test`, `npm run lint`, `npm run pack-all` through `PackAndRestart` after `_source` edits, and OpenSpec validation. Record runtime evidence in `runtime-verification.md`.

## Risks / Trade-offs

- **Player chooses an Actor of the wrong element** → Keep the spell text visible and cover the intended choice in E2E; do not imply automatic element enforcement.
- **Creature Actors lack numeric summoning difficulty/cost fields** → The current runtime falls back to 12; keep tiered spell costs and difficulties explicitly outside this source-only pass, and do not assert full rule automation.
- **Manual binding and readiness** → Preserve the existing rule text; source data only creates the base token.

## Migration Plan

No migration is needed. Repack the spell compendium after editing `_source`. Roll back by removing the new `preEffects` fields and repacking.

## Open Questions

The creature identity/type for _Staub wandle!_, _Stein wandle!_, and _Chimaeroform_ remains undecided and does not block the fourteen reviewed sources.
