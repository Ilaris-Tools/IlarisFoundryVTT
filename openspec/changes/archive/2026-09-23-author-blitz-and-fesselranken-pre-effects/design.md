## Context

Both spells already have a runtime path for every agreed mechanical result.
_Blitz dich find_ already activates automatic target-Magieresistenz but lacks
its timed modifier. _Fesselranken_ can use the established _Umklammern_
payload, including the existing escape interaction, but lacks the source
payload itself. The relevant examples are _Plumbumbarum schwerer Arm_ for a
timed amplified modifier and _Umklammern_ for the persistent hold effect.

## Goals / Non-Goals

**Goals:**

- Add only declarative spell source data for the two agreed effects.
- Preserve the existing target-MR and ActiveEffect materialization paths.
- Add regression coverage for source structure and successful-cast behavior.
- Correct the coverage inventory's stale _Dämonenbann_ entry.

**Non-Goals:**

- No new Pre-Effect field, processor behavior, item-sheet control, or escape
  variant.
- No _Dornenfessel_ damage-on-failed-escape behavior.
- No generic Zone filters, condition enforcement, or additional spell work.

## Decisions

### Keep the change source-only

The existing `preEffects` schema already describes both outcomes. The change
will add inline source payloads instead of a new spell-to-maneuver reference
mechanism, because the compendium has no such reference abstraction and a
second execution path would make this small change larger.

### Model Blitz as a timed semantic global modifier

_Blitz dich find_ will contain one non-instant Pre-Effect with `baseDuration:
4` and a global roll `ilarisModifier` of `-2`, using existing
`strongest-supernatural` stacking. Its `maechtigBonus: "-1"` is materialized
by the established processor once per Mächtige-Magie QS. The existing
`magicResistance.enabled` source property stays in place and remains outside
the Pre-Effect payload.

### Reuse the agreed Umklammern semantics for Fesselranken

_Fesselranken_ will inline the reviewed shape of _Umklammern_: a timed
non-instant Pre-Effect, native GS override `0`, global `-4` roll modifier with
additive stacking, and `ilarisEnding.type: "opposedEscape"`. At runtime the
existing processor records the caster UUID on the created effect and the
existing escape handler supplies the GE/KK counter-roll flow. This follows the
explicit product decision that _Fesselranken_ has the same Pre-Effect meaning
as _Umklammern_; it deliberately does not add a fixed-difficulty-16 escape
mode.

### Test source shape and one real cast per spell

Source-data tests give exact, fast coverage for values that the authoring
change owns. E2E-039 will be extended to observe _Blitz_ after its existing
target-MR flow; a new focused E2E-045 will cast _Fesselranken_ against a
selected target and observe the ActiveEffect and escape affordance. Existing
E2E-035 remains the behavioral regression coverage for the shared
`opposedEscape` handler.

## API Surface

- Existing use only: successful non-instant Pre-Effects create an
  [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  through
  [Actor#createEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#creatembeddeddocuments).
  This change does not extend either class or invoke a new method.
- Hooks: none added or modified. The existing escape path continues to use
  `Ilaris.postSkillRoll`; its listener and signature are out of scope.
- `foundry.utils.*`: none required. The community API reference was checked;
  no document or data transformation is introduced beyond the existing
  compendium packing workflow.

## Testing Strategy

- Extend `supported-spell-data.spec.js`, which reads JSON source directly, to
  assert every payload field and to prevent accidental addition of
  _Dornenfessel_. This remains a pure source-data unit test; no module mock is
  needed.
- Extend E2E-039 with a successful target-MR-gated _Blitz_ cast and its
  resulting target ActiveEffect.
- Create E2E-045 using existing Foundry fixtures, one GM caster and one
  selected target. It verifies _Fesselranken_'s timed hold and visible
  `Befreiungsprobe`; it does not reproduce the shared escape algorithm.

## Risks / Trade-offs

- [Source fields could diverge from the processor's expected payload] → Copy
  established source shapes and assert the complete data structure in the
  focused unit test.
- [The `-4` hold penalty could be mistaken for a new escape rule] → Record
  that this is the already agreed _Umklammern_ equivalence and retain the
  existing `opposedEscape` type unchanged.
- [Packed data can be stale in the E2E world] → Run `npm run pack-all` and
  `PackAndRestart` before E2E.

## Migration Plan

No migration is needed: only unreleased compendium source data changes. Pack
the sources, then restart the E2E world. Reverting the commit restores the
prior source and generated pack; no world document or schema data needs
conversion.

## Open Questions

None.
