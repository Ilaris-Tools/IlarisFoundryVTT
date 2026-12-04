## Context

The six `*faxius` Items and four _Schutzkreis_ Items are already authored. _Ignisphaero_, _Krähenruf_, _Skelettarius_, and _Dämonenbann: Magie unterdrücken_ supply tested data patterns that can be reused by 16 close source variants. The five remaining Sphaeros, two direct summon synonyms, and nine other antimagical suppression forms currently have no equivalent effect data. The [family audit](../../../../docs/develop/pre-effect-family-audit.md) distinguishes these from superficially similar walls, wider summons, and DH\*-spells.

## Goals / Non-Goals

**Goals:** Author the five sphere damage types, two direct summon equivalents, and nine _Magie unterdrücken_ profiles via existing `_source` schemas; preserve each source's own name/text and the shared templates' semantics. Verify all 16 individually as data and representative runtime capabilities through existing E2Es.

**Non-Goals:** New sphere movement/visibility logic; arbitrary creature-element matching; new _Schutzkreis_ mechanics; other anti-magic forms; further wall or DH\*-spell authoring; new per-spell E2Es.

## Decisions

1. **Clone only structured payloads, not entire Items.** For spheres, use the _Ignisphaero_ `spellSphere` values `baseDice: 4`, `dicePerQs: 1`, `stepDistance: 1`, `durationTurns: 2`, and map damage type `WASSER`, `ERZ`, `EIS`, `HUMUS`, `LUFT`. `requiresConcentration: true` follows the shared rule text. Do not copy FEUER/Nachbrennen; the damage-type setting selects the correct elemental side effect. Alternative rejected: a spell-name switch in `spell-spheres.js`.
2. **Keep summon source intent.** _Krähenruf (Tiergeist)_ shares the existing fixed Krähenschwarm UUID, 16 owner turns, and `+1` WS/AT/TP per QS. _Tairachs Krieger_ explicitly says it corresponds to _Skelettarius_ and therefore receives the same `untot` summon profile, while the beta's corpse/activation decisions stay manual. Alternative rejected: making all `*ruf` spells immediate world-Actor creation regardless of whether they call a present creature or summon a new one.
3. **Preserve explicit anti-magic forms.** Add `zone` and `preEffects` only inside each Item's `magie-unterdruecken` modification. Clone the _Dämonenbann_ 16-step circle, one-hour passive lifetime, caster inclusion, `-8` roll-only modifier, and `-4` per QS. Set `selector.fertigkeit` to the **affected** spell skill from each Item's text: Eigenschaften, Einfluss, Eis/Erz/Feuer/Humus/Luft/Wasser, Hellsicht, Illusion, Kraft, Umwelt, Verständigung, Verwandlung. The existing comma-separated selector parser can express _Elementarbann_'s six skills. Do not use the caster's potentially different `Antimagie` skill as the affected selector. Alternative rejected: restoring the removed in-memory `antiMagic` preset or adding nine name-specific branches.
4. **Stage independent source groups.** Spheres may be authored before duration-end detonation is applied, but the shared runtime remains partially manual until that separate change passes. The groups should be separately reviewable in one change and pack only after all source edits.

## API Surface

- Existing Foundry v14 classes exercised: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html). No class extension or new API call is proposed.
- Existing [`updateActor(actor, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) and [`updateCombat(combat, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) document update Hooks are used by current runtime; source authoring does not change their signatures.
- Existing `foundry.utils.deepClone`, `getProperty`, and `setProperty` remain as-is. Confirm against the [v14 utility namespace](https://foundryvtt.com/api/modules/foundry.utils.html) and [community API guidance](https://foundryvtt.wiki/en/development/api) during application. No new utility is warranted.

## Testing Strategy

- Extend `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` with a table over all 16 source Items; assert exact domain mapping and absence of effects on non-selected anti-magic forms. Extend `scripts/effects/pre-effects/_spec/antimagic-spell-modification-source-data.spec.js` if that is the canonical source test location after inspection.
- Reuse the real spell-modification resolver and `ilaris-modifier-resolver` in unit tests for _Elementarbann_'s multi-skill matching and exclusion of unrelated skills; avoid `jest.mock` of system-internal modules.
- Re-run existing sphere E2E-051, existing creature-summoning E2E, and existing antimagical suppression E2E after `PackAndRestart` in the baseline world with GM plus casting player. These establish capability flow; source assertions establish per-clone configuration. Add an E2E only if a newly discovered runtime behavior is necessary.

## Risks / Trade-offs

- [A textually similar spell differs in mechanics] → Limit this batch to the named 16 and compare rule text before each copy; move non-equivalent sources into a separate proposal.
- [Elementarbann applies to the wrong Fertigkeit] → Assert all six listed skills match and `Antimagie`/unrelated skills do not.
- [Summon source UUID is absent from configured packs] → Verify the fixed Krähenschwarm source and normal pack configuration before authoring.
- [Sphere appears complete despite manual movement/expiry] → Keep boundaries visible in the inventory and apply the duration-end change separately.

## Migration / Rollback

No world migration or schema change. Edit only `_source` JSON, run `npm run pack-all`, and restart before E2E. Roll back a group by reverting its source payloads and repacking; already placed effects/Actors may need ordinary GM cleanup.

## Open Questions

None for these direct clones. Wider summoning, walls, and DH\*-effects stay outside this change because their rule/data differences are not resolved by copying one payload.
