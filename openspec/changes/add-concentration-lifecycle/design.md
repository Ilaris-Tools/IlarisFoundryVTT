## Context

Some pre-effects persist only while their caster concentrates: an Active Effect,
summoned Actor/item, and Region may all be one spell application. They presently
lack a common owner/lifecycle. The agreed system model is deliberately smaller
than the full rule's per-phase action: concentration ends when the caster starts
another cast, makes another skill check, or takes damage and fails the required
Willenskraft check (difficulty 16, plus 4 for each just-suffered wound).

## Goals / Non-Goals

**Goals:** tag every concentrated artifact with caster/application provenance,
end exactly that application on agreed interruptions, present a target-owned
damage disturbance check, and clean up all owned artifacts atomically.

**Non-Goals:** enforcing a `Konzentration (voll)` action every initiative phase,
blocking free actions/reactions, inferring line of sight, or ending
concentration merely because damage was taken before its check fails.

## Decisions

### Give every cast one application identity

At cast resolution, a concentration-required pre-effect receives a generated
application id and caster Actor UUID. Every artifact it creates—ActiveEffect,
summoned Item, summoned Actor/Token, and Region—carries the same immutable
provenance. This lets cleanup find a spell application even where its artifacts
live in different document collections.

### Treat only agreed actions as automatic interruptions

The spell dialog notifies the lifecycle service before/when a new cast begins.
The common completed-skill path notifies it for a skill check unless that check
is explicitly the concentration disturbance check. Either event ends the
caster's active concentrated applications. This implements the requested
supplement without pretending to validate a full turn's declared action.

### Handle damage through a Willenskraft disturbance roll

When the concentrated caster receives damage, the shared damage path asks that
Actor's owner for a Willenskraft check with difficulty `16 + 4 × newly inflicted
wounds`. A successful check preserves all artifacts. Only a failed check calls
the cleanup service. The check itself is marked as concentration-related so it
does not recursively count as a forbidden ordinary skill check.

### Clean up by application id, not by spell name or caster alone

Cleanup queries the documented provenance and removes only matching embedded
effects/items, summoned documents/tokens, and Regions. It is idempotent: a
second interruption after the first is harmless, and two simultaneous
concentrated spells from the same caster cannot delete one another.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  stores persistent effect provenance and is removed through normal embedded
  document APIs.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  owns caster metadata, embedded Items/Effects, and the Willenskraft roll.
- [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html)
  remains the persistent owner of zone artifacts and carries matching flags.
- Existing spell, skill-roll, and shared damage event boundaries call one
  lifecycle service; `foundry.utils.deepClone` copies source artifacts safely.

## Testing Strategy

- Unit-test application-id creation and cleanup across every supported artifact
  kind, including two applications from one caster and idempotent double calls.
- Test new cast and ordinary skill check interruption while exempting the
  concentration disturbance check itself.
- Test damage at zero/one/multiple new wounds, success preserving all artifacts,
  and failure removing every matching artifact.
- Add owner/GM E2E coverage for casting, deliberate interruption, and each
  result of the target-owned Willenskraft prompt.

## Risks / Trade-offs

Cross-document cleanup is the main risk, hence provenance and idempotence are
first-class requirements. The reduced interruption model is intentionally
transparent: it covers the user-agreed observable events without falsely
claiming turn-by-turn action enforcement.

## Migration Plan

No migration is needed. New provenance is additive and older effects lacking it
are ignored. Rollback removes the lifecycle calls and leaves existing documents
untouched. Repack only if a source spell gains the concentration flag; restart
Foundry before E2E.

## Open Questions

None. The scope explicitly excludes the periodic full-concentration action.
