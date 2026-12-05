## Context

_Ignisphaero_ is neither an instant target spell nor a static wall. It creates a
caster-controlled sphere that may be deliberately detonated, resolving a round
area whose damage declines with distance from its center. The table—not token
automation—continues to manage movement and sight contact. If concentration
ends, the sphere must disappear with the rest of its cast application.

## Goals / Non-Goals

**Goals:** create an inspectable caster-owned sphere Actor/Token, offer a
permission-checked Detonieren action, resolve source-defined circular falloff
through normal zone damage, and participate in concentration cleanup.

**Non-Goals:** automatic sphere movement per initiative, automated line of
sight, movement prevention/pushback, or a hand-written fire side-effect path.

## Decisions

### Use a caster-owned summoned Actor as the control surface

The pre-effect creates the sphere as an Actor/Token with caster and application
provenance and an embedded `Detonieren` action. Only the caster's authorized
owner (and GM) can invoke it. A player requests detonation by updating the owned
Actor; the GM resolves Foundry v14's `updateActor` Hook with its authenticated
`userId`, then checks caster ownership. The action does not trust a client-supplied
socket identity. This follows the existing summon model and makes
the controlled object visible, placeable, and removable without inventing an
invisible projectile state.

### Detonate once into a circular source zone

The action atomically marks the sphere spent, materializes a non-persistent
round Region centered on its Token, selects contained targets, and passes each target's planar
distance from the center to the spell's declarative damage-falloff resolver.
The resolver produces the specified reduced formula/band at greater distance;
it does not infer distance from target order. The Region is ephemeral so no
asynchronous Region membership update can race sphere deletion. The sphere is
cleaned up according to the authored lifecycle, so a second click cannot deal
damage twice.

### Reuse common lifecycle and elemental handling

The summoned Actor carries the concentration application id. The concentration
service removes it if the caster is interrupted before detonation. Detonation
uses the normal damage type configured for fire, so _Nachbrennen_ is owned by
the elemental dispatcher. Sight contact remains a documented player/GM ruling,
not a fake automated check.

## API Surface

- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  owns the sphere's action, caster provenance, and lifecycle metadata.
- [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html)
  provides the placed center point for the round area.
- [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html)
  represents the materialized circular detonation area where appropriate.
- Existing controlled Item/action, zone, and direct-damage helpers remain the
  execution boundaries; `foundry.utils.deepClone` copies source templates.
- [updateActor](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html)
  supplies the authenticated updater's `userId` for player detonation.

## UI Acceptance Contract

The sphere uses the existing Kreatur sheet. Its ordinary name/image header remains first;
the single `Detonieren` button appears immediately below that header and before the
normal creature status block. It is disabled once spent. Ordinary Kreatur sheets
show no button. No theme-sensitive styling is added, so the current world theme
is sufficient for visual verification. The embedded `Detonieren` Item documents
the action; the sheet button executes it without a spell roll.

## Testing Strategy

- Unit-test caster/GM authorization, provenance, duplicate detonation guard,
  and cleanup on detonation and concentration loss.
- Test targets at the center, each falloff boundary, and outside the radius with
  deterministic geometry/damage assertions.
- Test that the fire type delegates to the elemental dispatcher and no separate
  _Nachbrennen_ branch is introduced.
- Add a Scene/Combat E2E placing the sphere, detonating as its owner, and
  inspecting radial target outcomes plus concentration cleanup before detonation.

## Risks / Trade-offs

Actor-backed state is intentionally more visible than a transient template but
gives the caster a durable, permission-aware control surface. A planar distance
model is consistent with Foundry scenes; it cannot claim three-dimensional
ballistics or resolve sight automatically.

## Migration Plan

No migration is required. Sphere documents are newly created and have explicit
provenance for cleanup. Repack source data and restart Foundry before E2E;
rollback removes the summon/action template and its resolver.

## Open Questions

None beyond the ordered shared dependencies. Exact falloff values are authored
from the existing compendium rule text rather than hard-coded in the generic
resolver.
