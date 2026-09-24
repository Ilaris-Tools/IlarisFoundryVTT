## Why

_Corpofesso Gliederschmerz_ requires fatigue at an effect-owned DH\* interval after physical skills and combat rolls; no shared event classification exists.

## What Changes

- Add a `körperlich` skill category and common completed-roll event for skill and combat dialogs.
- Track a separate DH\* interval/counter per causing ActiveEffect and apply exhaustion when it matures.
- Author Corpofesso only after the shared event capability exists.

## Capabilities

### New Capabilities

- `physical-exertion-effects`: Effect-owned physical-roll intervals and exhaustion outcomes.

### Modified Capabilities

- `spell-pre-effect-data`: Add Corpofesso source data.

## Impact

Touches skill data, combat and skill dialog completion Hooks, [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), health updates, source data, and E2E. No migration is required.

## Testing Impact

Unit-test category matching, independent intervals, combat/skill event parity, and expiry; E2E deterministic physical and nonphysical rolls.

## Proposal Self-Review

**Decision: PASS**

- **Scope:** Defines one common completed-roll classification and effect-owned
  exertion intervals for Corpofesso. It does not infer activity from Token
  movement or create a global fatigue simulation.
- **Affected requirements:** Covers physical skill categories, combat-roll
  parity, DH\*-based independent intervals, exhaustion, MR-gated source data,
  and expiry.
- **API evidence:** Existing completed-roll boundaries, ActiveEffect state, and
  Actor health updates are sufficient; the change does not need an undocumented
  combat turn hook.
- **Testing impact:** Categories, combat parity, independent concurrent effects,
  threshold timing, nonphysical exclusions, and effect expiry all need tests.
- **Migration and rollback:** Skill category metadata and effect counters are
  additive; existing rolls and Actors preserve their current behavior on
  rollback.
- **UI ordering:** The skill category is informational/selectable data and
  combat already emits a roll; no extra action dialog is introduced.
