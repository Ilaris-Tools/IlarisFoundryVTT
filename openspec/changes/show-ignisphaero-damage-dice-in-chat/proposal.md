## Why

Ignisphaero currently shows the damage result in chat while the number of dice retained after distance reduction is only apparent from the preview or implementation.

## What Changes

Add the spell name and retained dice count to each existing sphere damage result. Use the shared sphere path for its sibling spells.

## Capabilities

### Modified Capabilities

- `detonatable-spell-spheres`

## Impact

This modifies existing combat behavior or its presentation. Foundry v14 API surface includes [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

Use the existing Roll.evaluate result and ChatMessage.create path. Reuse foundry.utils.escapeHTML for source labels. The existing updateActor(actor, changed, options, userId) detonation listener stays outside the presentation change.

## Testing Impact

Extend spell-spheres and damage chat tests to verify shared roll slicing, exact counts and unchanged totals, including positive damage below WS and ordinary damage with no optional context.

Extend E2E-051 to assert the per-target dice detail next to existing raw damage assertions for centre, edge and outside. Check concentration and timeout routes through the shared detonation. Retain the existing numeric falloff assertions. Run in the isolated Foundry v14 E2E world with the normal GM and player identities.

## Proposal Self-Review

**Decision: PASS**

Scope is the shared affected flow. The delta describes the observable behavior and regression cases. The linked v14 APIs and existing call sites establish the integration points. The change needs no persistent data migration. Reverting the implementation restores the previous behavior. The design describes where the player sees the new information or control and how it relates to the existing flow.
