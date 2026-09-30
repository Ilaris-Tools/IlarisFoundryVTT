## Context

_Corpofrigo Kälteschock_ already uses the target MR workflow, but its real
ongoing effect cannot be represented by an ordinary numeric Active Effect:
Geschwindigkeit is derived, the spell repeatedly halves it, and its Athletik
penalty applies only when the player declares a movement-related check.

## Goals / Non-Goals

**Goals:** introduce a deterministic multiplicative GS contribution, retain the
MR gate, add an explicit `bewegung` roll situation for applicable checks, and
author the eight-phase spell data with Mächtige-Magie scaling.

**Non-Goals:** automatic movement classification from animation or Token
coordinates, a blanket Athletik penalty, a global combat malus, or a second
Erfrieren implementation.

## Decisions

### Compose speed factors in derived preparation

An effect contributes a semantic GS factor rather than writing a derived field.
Its component uses `operation: "multiply"`, `value: "0.5"`, and, when
amplified, `maechtigFactor: "0.5"`. The actor's existing preparation path
calculates normal GS first and multiplies all active factors in deterministic
order afterwards. Corpofrigo therefore provides `1/2` at base and one
additional halving for each applicable Mächtige-Magie increment, yielding the
agreed `1/2`, `1/4`, `1/8`, … progression. The existing minimum GS of 1 still
applies. The resolver leaves source GS and unrelated derived data untouched and
refreshes naturally when the effect expires.

### Make movement a deliberate roll situation

The skill/combat roll context gains a stable `bewegung` situation tag wherever
the existing UI permits the table to state what a roll is for. Corpofrigo's
Athletik modifier selects both `Athletik` and that tag. An ordinary Athletik
check therefore remains unaffected unless the player/GM marks it as movement;
combat rolls are not silently relabelled as movement.

### Reuse the target-MR boundary

Casting continues to resolve target MR as currently implemented. The authored
effect is only created after MR allows it. Corpofrigo has no damage roll, so it
does not dispatch an elemental side effect. Resolving the target's W20 also
refreshes the dialog's dedicated casting-summary part: it was initially
disabled while MR was pending and must regain its cast action once the final
difficulty is available.

## API Surface

- [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html)
  stores duration, multiplier, and semantic roll-selector metadata.
- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)
  data preparation remains the authority for displayed/effective derived GS.
- Existing skill and combat dialog completion hooks carry the already selected
  roll situation into the semantic modifier resolver.
- `foundry.utils.deepClone` keeps copied compendium effect data independent of
  the source spell before it becomes embedded Actor state.

## Testing Strategy

- Unit-test one through several halving levels, coexisting speed modifiers, and
  expiry restoring the original derived GS.
- Test an Athletik modifier with and without `bewegung`, plus another skill with
  the same tag, to prove both selector dimensions are required.
- Test that failed MR creates no effect and successful MR creates the correctly
  scaled duration/effect.
- Add an E2E cast against a target-owned MR roll and a movement-labelled
  Athletik roll in the local world.

## Risks / Trade-offs

Asking the table to classify movement is intentional: inferring intent from a
skill name or Token update would be less accurate. Multiplicative composition
needs explicit tests because additive assumptions in a derived-data path would
silently produce wrong fractions.

## Migration Plan

No migration is required. Existing Actors have no multiplier payload and retain
their current GS. Repack the spell source, restart Foundry for E2E, and roll
back by removing the semantic resolver and authored effect.

## Open Questions

None for the requested slice.
