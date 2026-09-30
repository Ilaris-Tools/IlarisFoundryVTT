## Context

Damage types are configurable by the GM and already carry an
`elementalSideEffect` selection, but only fire's _Nachbrennen_ has runtime
handling. The default rules also define Erfrieren, Ertränken, Fesseln,
Niederschmettern, and Zurückstoßen. Some effects arise without damage; those
must use a countercheck rather than silently treating missing damage as success.

## Goals / Non-Goals

**Goals:** retain GM-configured mapping, dispatch stable effect ids through one
target-owned check flow, distinguish damage-type attributes from source-defined
no-damage counterchecks, model durations and exhaustion/conditions, and use
clear GM notices where the system lacks physical automation.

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

Each damage type also stores `behavior.elementalSideEffectAttribute` for its
damage-triggered check. The six default mappings use KO for fire/ice, GE for
water/humus, and KK for ore/air. The GM may change this attribute independently
of the effect id. Existing world entries with no attribute remain valid and use
the default attribute for the selected effect id as a compatibility fallback.

### Use target-owned checks for both trigger forms

Damage carries the number of wounds inflicted by this one attack into the
dispatcher, not the Actor's accumulated wounds. A damage-based side effect
triggers only when that attack inflicts at least two wounds. The target rolls
the attribute configured on that damage type (or its effect-id fallback), never
a skill/talent, at difficulty `20 + 4 * (inflictedWounds - 2)` for all six
default effects (two wounds: 20; three: 24; four: 28).

A source that causes an elemental effect without damage instead asks the
target for a countercheck. Its explicitly configured Fertigkeit with optional
Talent, or Attribut, takes precedence over the damage-type setting. The
existing `avoidTest` selection can supply this source-owned choice; its result
must not cause a second side-effect check for the same trigger. If the source
specifies no check type, use the associated damage type's configured attribute;
if it has no associated damage type or that field is missing, use the selected
effect id's default attribute. This no-damage check uses the source-provided
base difficulty plus `4 * maechtigeQs`. The wound and Mächtige-Magie scaling
paths are mutually exclusive. In both paths the target owner rolls, not the GM.

### Author no-damage effects explicitly on the Pre-Effect

A no-damage source stores its selected stable ids in
`preEffect.elementalSideEffectIds`, an array even when only one id is selected.
It does not need a damage type. The Pre-Effect editor offers the supported ids;
free-text spell descriptions are never parsed to infer mechanical effects.
When `avoidTest` is enabled, its one target-owned result gates all listed ids:
failure applies each outcome once, success applies none, and the dispatcher
must not request another check. Without a configured check type, the existing
attribute fallback order applies; an explicit source difficulty remains the
base for the countercheck. Multiple ids with differing fallback attributes
require an explicit source check type so one roll remains unambiguous.

_Aeolitus Windgebraus_ is the concrete single-id example: its existing KK-16
`avoidTest` can carry `niederschmettern`. The _Sturm_ modification applies both
`niederschmettern` and `zurueckstossen` after the same failed KK-16 check.
Equivalent existing condition/marker payloads must be removed or reconciled
when authoring these ids so one spell does not apply the outcome twice. A
zone-based no-damage effect similarly attaches the Pre-Effect ids to the
specific zone trigger, not to an unrelated crossing-damage event.

### Model each default outcome narrowly

- **Erfrieren:** Default KO 20 causes one Erschöpfung at two wounds; three wounds
  from one attack require KO 24, with further wounds following the shared
  scaling rule.
- **Ertränken:** Default GE 20 creates a timed _handlungsunfähig_ marker through the
  overnext initiative phase. It remains a visible rule marker until combat
  action management exists.
- **Fesseln:** Default GE 20 applies a four-initiative-phase no-movement effect/marker;
  it does not invent an escape sub-system.
- **Niederschmettern:** Default KK 20 applies the existing prone/position outcome when
  available instead of duplicating combat modifiers.
- **Zurückstoßen:** Default KK 20 produces an explicit GM movement notice for four
  steps; no Token is moved automatically.
- **Nachbrennen:** preserves its extinguishable delayed-wound lifecycle behind
  the common dispatcher; its check defaults to KO and follows the shared
  difficulty scaling.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  represents timed markers and persistent outcomes.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  provides embedded-effect updates and exhaustion/derived-data refresh.
- The existing `Ilaris.postSkillRoll` integration resolves target-owned checks;
  the dispatcher does not create a parallel event protocol.
- `foundry.utils.randomID` identifies individual pending prompts/effect
  applications without mutating source settings.

## UI Acceptance Contract

- In the existing damage-type editor's **Verhalten** fieldset, keep the current
  behavior checkboxes and **Elementarer Nebeneffekt** control in place. Put the
  new **Prüfattribut** selector immediately after that control. It must show
  the configured value or the default for the selected id without overwriting
  a GM-edited setting.
- In each spell Pre-Effect card, put **Elementare Nebeneffekte** immediately
  before **Widerstands-Probe**. The ids remain visible/editable even when the
  resistance subsection is disabled. Preserve the existing resistance field
  order and the existing sheet/tab order for ordinary spells and spell
  modifications; both use the shared Pre-Effect editor.
- No new theme colors or CSS treatment are required. Verify rendering in the
  test world's configured dark theme against the current damage-type dialog
  and Pre-Effect card, with all controls visible and no clipped or duplicate
  sections. This theme scope reflects the running E2E world rather than a
  theme-specific design change.

## Testing Strategy

- Unit-test setting-to-id dispatch, unknown/missing ids, each attribute, and
  the no-trigger boundary below two wounds plus difficulties at two/three/four
  wounds for all six ids.
- Test a GM-selected damage-type attribute, missing-field fallback for existing
  worlds, and source Fertigkeit/Talent/Attribut precedence over both attribute
  fallbacks on no-damage triggers. Assert a single check per trigger.
- Test explicit Pre-Effect ids with no damage type, one failed check applying
  one or several outcomes exactly once, success applying none, and no duplicate
  outcome from an equivalent legacy condition/marker.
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

No Actor or settings migration is required. Existing world mappings continue to
work: a missing `elementalSideEffectAttribute` falls back by effect id, whereas
an explicit GM value remains authoritative. Unsupported effect ids are harmless
no-ops. Rollback removes the resolver while leaving world settings intact. E2E
runs require a Foundry restart after code or pack changes.

## Open Questions

None. The agreed scope accepts marker/GM-notification semantics until combat
action management is implemented.
