## Context

_Corpofesso Gliederschmerz_ says that a target suffers one Erschöpfung every
DH\* initiative phases when it undertakes strenuous movement—explicitly running
or fighting. The system can observe a completed skill check and every combat
dialog roll, but currently has neither shared activity classification nor
per-effect progress. The relevant interval must belong to each causing effect,
not to an Actor-wide counter that would mix independent spells.

## Goals / Non-Goals

**Goals:** mark relevant skills as `körperlich`, publish one normalized completed
roll record from skill and combat dialogs, maintain independent Corpofesso
intervals based on the affected Actor's DH\*, and add exhaustion only when the
interval matures.

**Non-Goals:** tracking physical activity from free Token moves, treating every
skill as strenuous, changing how DH\* itself is calculated, or deduplicating
separate spell applications into one shared timer.

## Decisions

### Store classification in skill data and normalize roll completion

Skill source data gains a stable `körperlich` category where appropriate. A
small compatibility map classifies the established _Athletik_ skill until
already embedded actor Items have been updated through ordinary character data
maintenance. The
skill dialog includes its skill category and any user-declared movement context
in the completed-roll payload. Every combat dialog publishes the same normalized
payload with `combat: true`, because fighting is expressly strenuous for this
spell. This gives effects a semantic event rather than guessing from rendered
UI or chat text.

### Let each Active Effect own its own DH\* progress

The Corpofesso effect persists its own counter and the resolved interval derived
from the affected Actor's DH\* when the effect is created. Each qualifying event
advances only that effect. When the counter reaches the interval, the effect
applies exactly one Erschöpfung and advances/resets according to the authored
interval semantics. Two effects therefore progress independently even if they
were applied by the same caster in the same combat.

The authored source uses the existing spell text exactly: no Mächtige-Magie
variant is implied, and the normal target MR gate must complete before the
effect exists.

### Qualify running and fighting without overbroad inference

A combat record always qualifies. A skill record qualifies when its category is
`körperlich` and its roll context indicates strenuous movement, using the same
explicit movement classification introduced for movement-aware effects. A
nonphysical skill and an unclassified physical skill do not advance Corpofesso.
The player/GM therefore retains the necessary table judgment about whether a
specific skill check represents running or comparable exertion.

### Handle lifecycle through the effect

The resolver reads and writes only the matching embedded ActiveEffect state. On
expiry, dispel, or target MR failure there is no remaining listener/counter;
subsequent rolls do nothing. Health changes use the normal Actor exhaustion path
so other exhaustion sources remain compatible.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  stores per-application counter, interval, and source provenance.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  supplies DH\*, owns effects, and receives ordinary exhaustion updates.
- Existing skill and combat completion hooks emit one normalized system event;
  no polling or Token-update hook is introduced.
- `foundry.utils.deepClone` copies source-derived effect/counter metadata safely
  when Corpofesso is embedded on the target.

## Testing Strategy

- Unit-test `körperlich` category propagation, movement-context selection, and
  automatic combat qualification from both relevant dialogs.
- Test a DH\* interval boundary, repeated intervals, nonqualifying rolls, and
  correct one-point exhaustion increments.
- Test two effects with distinct DH\*/progress values on the same Actor to prove
  there is no shared counter.
- Test target MR failure, expiry, and effect deletion leave no active response.
- Add deterministic E2E with physical movement-labelled skill rolls, combat
  rolls, nonphysical rolls, and observable exhaustion at the expected boundary.

## Risks / Trade-offs

Classifying intent requires a small player/GM declaration, but that is more
accurate than deriving exertion from a Token's location. Persisting progress on
the effect prevents interference at the cost of one embedded update per
qualifying roll; the intervals are low-frequency and the behavior is auditable.

## Migration Plan

The category and effect metadata are additive. Existing embedded _Athletik_
Items retain their established classification through the compatibility map;
other skill data without a category remains nonqualifying until authored
deliberately. Rollback removes
the event consumer and source effect without changing stored health values that
were legitimately applied. Repack the changed skill/spell sources before E2E.

## Open Questions

None. The compendium text fixes the cadence as one Erschöpfung every DH\*
initiative phases after qualifying strenuous activity.
