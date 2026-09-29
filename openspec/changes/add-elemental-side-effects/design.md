## Context

Damage types are configurable by the GM and already carry an
`elementalSideEffect` selection, but only fire's _Nachbrennen_ has runtime
handling. The default rules also define Erfrieren, Ertränken, Fesseln,
Niederschmettern, and Zurückstoßen. Some effects arise without damage; those
must use a countercheck rather than silently treating missing damage as success.

## Goals / Non-Goals

**Goals:** retain GM-configured mapping, dispatch stable effect ids through one
target-owned countercheck flow, model durations and exhaustion/conditions, and
use clear GM notices where the system lacks physical automation.

**Non-Goals:** action-economy enforcement for _handlungsunfähig_, automatic
Token relocation for Zurückstoßen, or a hard-coded global mapping that overrides
world settings.

## Decisions

### Keep effect ids stable and mappings configurable

The supported ids are `nachbrennen`, `erfrieren`, `ertraenken`, `fesseln`,
`niederschmettern`, and `zurueckstossen`. Default damage types map fire, ice,
water, humus, ore, and air to those ids, but the existing settings remain the
source of truth. An unset or unknown id is a safe no-op with diagnostic logging,
not a failed damage application.

### Use target-owned checks for both trigger forms

Damage carries the number of wounds inflicted by this one attack into the
dispatcher, not the Actor's accumulated wounds. A damage-based side effect
triggers only when that attack inflicts at least two wounds. The target then
rolls the relevant attribute check at difficulty `20 + 4 * (inflictedWounds - 2)`
for all six default effects (two wounds: 20; three: 24; four: 28). A source that causes an
elemental effect without damage instead asks the target for a countercheck at
its source-provided base difficulty plus `4 * maechtigeQs`. These are
alternative trigger paths; neither scaling is added to the other. This avoids
the GM client rolling on behalf of a player and matches the rule distinction.

### Model each default outcome narrowly

- **Erfrieren:** KO 20 causes one Erschöpfung at two wounds; three wounds
  from one attack require KO 24, with further wounds following the shared
  scaling rule.
- **Ertränken:** GE 20 creates a timed _handlungsunfähig_ marker through the
  overnext initiative phase. It remains a visible rule marker until combat
  action management exists.
- **Fesseln:** GE 20 applies a four-initiative-phase no-movement effect/marker;
  it does not invent an escape sub-system.
- **Niederschmettern:** KK 20 applies the existing prone/position outcome when
  available instead of duplicating combat modifiers.
- **Zurückstoßen:** KK 20 produces an explicit GM movement notice for four
  steps; no Token is moved automatically.
- **Nachbrennen:** preserves its extinguishable delayed-wound lifecycle behind
  the common dispatcher; its KO check follows the shared difficulty scaling.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  represents timed markers and persistent outcomes.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  provides embedded-effect updates and exhaustion/derived-data refresh.
- The existing `Ilaris.postSkillRoll` integration resolves target-owned checks;
  the dispatcher does not create a parallel event protocol.
- `foundry.utils.randomID` identifies individual pending prompts/effect
  applications without mutating source settings.

## Testing Strategy

- Unit-test setting-to-id dispatch, unknown/missing ids, each attribute, and
  the no-trigger boundary below two wounds plus difficulties at two/three/four
  wounds for all six ids.
- Test effect duration metadata and marker-only behavior separately from the
  countercheck result.
- Assert that a no-damage source opens the countercheck path, uses the
  source-provided base plus four per Mächtige-Magie quality stage, and never
  assumes a wound count or adds wound scaling.
- Add deterministic E2E coverage with a target owner accepting/rolling the
  prompt, plus representative timed-effect cleanup.

## Risks / Trade-offs

Markers deliberately communicate rules the system cannot yet enforce. That is
more honest than faking action denial or moving player Tokens. A central
dispatcher adds coupling to direct damage, but it is the only way to preserve
consistent configured damage-type behavior.

## Migration Plan

No Actor migration is required. Existing world mappings continue to work;
unsupported values are harmless no-ops. Rollback removes the resolver while
leaving world settings intact. E2E runs require a Foundry restart after code or
pack changes.

## Open Questions

None. The agreed scope accepts marker/GM-notification semantics until combat
action management is implemented.
