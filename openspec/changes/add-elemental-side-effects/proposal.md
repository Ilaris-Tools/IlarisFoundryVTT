## Why

Only _Nachbrennen_ is resolved from configured damage types. The remaining default element effects are missing despite the existing `elementalSideEffect` registry field.

## What Changes

- Add target-owned countercheck dispatchers for Erfrieren, Ertränken, Fesseln, Niederschmettern, and Zurückstoßen.
- Bind default damage types to those stable effect ids while retaining GM-configurable mappings.
- Let each damage type configure the attribute for its damage-triggered side-effect check; let a no-damage source choose its own countercheck before using attribute fallbacks.
- Trigger damage-based side effects from two wounds in one attack and apply +4 per further wound; use +4 per Mächtige-Magie quality stage on a no-damage countercheck instead.
- Use timed effects/markers and GM notices where combat-action or Token movement automation is unavailable.

## Capabilities

### New Capabilities

- `elemental-side-effects`: Configured damage-type side effects and their outcomes.

### Modified Capabilities

_None._

## Impact

Touches [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor updates, existing post-skill-roll Hooks, damage settings, direct damage helper, unit tests, and elemental E2E coverage. No schema migration.

## Testing Impact

Unit-test both difficulty-scaling paths, check-selection precedence, each outcome, and no-op unknown id; add deterministic owner-client E2E coverage for representative effects.

## Proposal Self-Review

**Decision: PASS**

- **Scope:** Resolves the six configured default elemental outcomes, including
  existing _Nachbrennen_; it does not attempt combat action management or
  automatic Token relocation.
- **Affected requirements:** The new capability defines stable effect ids,
  target-owned checks, timed markers, the damage/no-damage trigger split, and
  their distinct check-selection and difficulty-scaling rules.
- **API evidence:** Existing ActiveEffects, Actor updates, target roll hooks,
  and direct damage helpers are the integration points; no custom document type
  is needed.
- **Testing impact:** Each id, both scaling formulas, source-vs-setting check
  precedence, duration, and unknown-id no-op need unit coverage; owner-client
  E2E validates prompts and persistence.
- **Migration and rollback:** The GM-controlled mapping remains authoritative,
  and added ids/attribute fields are additive. Existing world entries without
  an attribute use effect-id defaults; reverting the dispatcher leaves unknown
  mappings harmless rather than corrupting Actors.
- **UI ordering:** The damage-type editor gains an attribute selector beside
  the side-effect id. Prompts follow existing target-owned countercheck
  ordering; visible action restrictions remain markers.
