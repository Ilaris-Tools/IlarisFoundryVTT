## Context

The prior `author-creature-summon-spell-sources` change covered fourteen spells and deferred three creation spells because their creature type mapping was undecided. The spell text now supports `golem` for _Staub wandle!_ and _Stein wandle!_, and `chimaere` for _Chimaeroform Hybridgestalt_. The `kreatur` Actor model stores `system.kreaturentyp` as a free string; the existing summon picker matches that value exactly against the spell's `summonCreature.kreaturentypen` list.

The default `Ilaris.kreaturen` pack has no Actor classified `golem` or `chimaere`. `Alter Golem` is `mythen`; `Weißer Hetzer`, whose description calls it a Chimera, is `daimonid`. Changing the latter would alter existing daimonid target filters. This change authors the spell types without silently reclassifying creature Actors.

## Goals / Non-Goals

**Goals:**

- Give the three creation spells one base summon profile each with their reviewed creature-family value.
- Preserve the existing rule text and make the current empty-picker boundary visible and testable.
- Update coverage documents so they no longer describe the three spell Pre-Effects as missing.

**Non-Goals:**

- New or reclassified creature Actors, a sand Golem or Chimera stat block, or creature art.
- A central creature-type enum, new picker logic, or changes to zone target filters.
- Automatic material validation, one-hour readiness, binding, domination, bound-resource cost, or creature-specific summoning difficulty/cost.

## Decisions

1. **Use ASCII type values.** `golem` and `chimaere` match the existing lower-case string identifiers such as `daemon` and `elementar`. The picker already displays configured type strings and needs no enum or schema change.
2. **Reuse the base permanent summon profile.** The three sources receive the same zero-duration, non-instant payload used by _Skelettarius Totenherr_, changing only the allowed type. An Actor selected from a configured pack can then use the existing runtime without spell-name branches.
3. **Preserve existing Actor classification.** Retyping `Weißer Hetzer` would remove it from the `daimonid` predicate used by _Schutzkreis gegen Daimonide_. Retyping `Alter Golem` would remove it from `mythen` predicates. The request to add spell creature types does not authorize those unrelated behavior changes. The current default pack's empty selector is explicitly documented until matching Actors are provided.

## API Surface

- Reused Foundry classes: spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), source [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), configured [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) and its `getIndex` lookup, and the existing successful-summon [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html)/[TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) path. No class is extended and no new API call is added.
- Hook events: none added, listened to, or triggered by this source-only change.
- `foundry.utils.*`: existing `deepClone`, `diffObject`, and `randomID` in the unchanged summon path. The [community API wiki](https://foundryvtt.wiki/en/development/api) and the linked v14 pages are reviewed during apply before assuming behavior.

## Testing Strategy

- Unit Tests: add exact source-data assertions for the three spell Items, matching type values, permanent base profile, unchanged German rule text, and no fixed source UUID. Verify that existing pack Actors are not silently reclassified.
- E2E Tests: use the dedicated GM world and the packed spell sources to open the existing casting dialog for one Golem and _Chimaeroform_. Confirm the allowed type is shown and the default pack's empty Actor selector shows its existing warning; no successful cast is asserted without a matching source Actor. Re-run E2E-035 for generic summon regression coverage.
- Run `npm install`, `npm test`, `npm run lint`, strict OpenSpec validation, and `PackAndRestart` after `_source/` edits before E2E. Record results in `runtime-verification.md`.

## Risks / Trade-offs

- **No matching Actor in the default pack** → The picker stays empty and does not create a token. State this clearly in docs and test the visible warning. A future Actor-data change can make the new types castable without changing the spells.
- **Material mismatch** → Do not silently use the stone `Alter Golem` for _Staub wandle!_'s sand Golem or invent an unsupported stat block.
- **Existing `daimonid` semantics** → Preserve `Weißer Hetzer` so protective-circle behavior is unchanged.

## Migration Plan

No migration. Pack the edited spell `_source/` data. Roll back by removing the three new `preEffects` payloads and repacking.

## Open Questions

Which published or custom Actor should represent a sand Golem and a Chimera in the configured pack? This does not block type authoring but does block immediate token creation from the default pack.
