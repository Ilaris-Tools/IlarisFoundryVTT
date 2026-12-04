## Why

_Blitz dich find_ und die Basiswirkung von _Fesselranken_ sind vollständig
durch vorhandene Pre-Effect-Bausteine abbildbar, besitzen in den
Compendium-Quelldaten aber noch keine Wirkung. Das kleine, rein datengetriebene
Change vervollständigt beide Zauber ohne neue Regelmechanik.

## What Changes

- Author the existing timed global roll modifier for _Blitz dich find_: `-2`
  for four Initiative phases, with `-1` per Mächtige-Magie-QS. The existing
  target-Magieresistenz marker remains unchanged.
- Author _Fesselranken_ as the agreed equivalent of the existing
  _Umklammern_ Pre-Effect: GS `0`, global `-4` roll modifier, supported
  GE/KK opposed-escape ending, and four Initiative phases.
- Add source-data regression assertions and focused end-to-end coverage for
  both successful-cast effect applications.
- Correct the Pre-Effect coverage inventory: _Dämonenbann — Magie
  unterdrücken_ is already implemented as its explicit structured spell form
  and is not an open Quick Win.

This change is purely additive to compendium source data and test coverage. It
does not alter the Pre-Effect processor, target-Magieresistenz flow, escape
flow, or item-sheet UI. _Dornenfessel_, generic Zone filters, and all other
spell gaps remain out of scope.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `spell-pre-effect-data`: Define the reviewed source representations and
  successful-cast results for _Blitz dich find_ and _Fesselranken_.
- `pre-effect-e2e-tests`: Cover the two newly authorable compendium spells in
  a running Foundry world.

## Impact

- Compendium source Items:
  `Blitz_dich_find_H5aRgUe56wz8kWiT.json` and
  `Fesselranken_RtN05aDzNUiYm3gy.json`.
- Existing source-data assertions in
  `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js` and
  focused Playwright coverage in `e2e/cases/`.
- Existing runtime integration only: successful non-instant Pre-Effects create
  an [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  through the established
  [Actor embedded-document API](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#creatembeddeddocuments).
  The _Fesselranken_ ending reuses the existing `opposedEscape` handling; no
  Foundry class, Hook event, or `foundry.utils.*` helper is added or modified.

## Testing Impact

- Extend the existing source-data unit test with exact assertions for both
  spell payloads, including duration, modifier values, Mächtige Magie, GS
  override, and `opposedEscape` ending.
- Add focused E2E coverage that casts each spell successfully against a
  selected target and observes the resulting ActiveEffect. The _Blitz dich
  find_ path also proves that its existing target-MR gate still precedes the
  effect; the _Fesselranken_ path proves the visible supported
  `Befreiungsprobe` action.
- Use the established local E2E world, a GM caster and an eligible selected
  target. No new players, fixtures, or shared helpers are expected; E2E-039
  is the regression-adjacent target-MR case.

## Proposal Self-Review

**Decision: PASS**

- **Scope:** Limited to the two source-only Quick Wins and the necessary
  inventory correction. _Dornenfessel_, Zone filtering, custom escape rules,
  processor/schema/sheet changes, and unrelated spells are explicitly out of
  scope.
- **Affected requirements:** Delta specs fully modify
  `spell-pre-effect-data` and add the corresponding E2E requirement under
  `pre-effect-e2e-tests`; each named capability has a delta artifact.
- **API evidence:** The proposal and design identify the established
  [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  and
  [Actor#createEmbeddedDocuments](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#creatembeddeddocuments)
  path. No Foundry API, Hook, or utility is introduced or changed.
- **Testing impact:** Exact JSON source assertions, an E2E-039 extension, a
  focused E2E-045, and the existing E2E-035 regression are specified with
  their required world and user context.
- **Migration and rollback:** No migration is required because this modifies
  unreleased compendium source data only; a revert and pack rebuild restores
  the previous state.
- **UI ordering:** Not applicable. No sheet or dialog markup changes; the
  existing effect-row action is only exercised by E2E coverage.
