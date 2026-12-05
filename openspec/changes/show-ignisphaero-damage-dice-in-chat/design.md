## Context

Ignisphaero currently shows the damage result in chat while the number of dice retained after distance reduction is only apparent from the preview or implementation.

## Goals

Make the result understandable for each affected target from the same chat message that reports its damage.

## Decisions

Compute the retained dice and total from the same sorted slice of the one shared blast roll. Pass the count, rolled dice count and source name as optional structured context to the existing damage chat rendering. At the top of each existing result, show concise German text such as ‘Ignisphaero · 2 von 4W6 · 11 TP’. Retain the detail when the damage causes zero wounds. Targets receiving zero dice generate no damage or extra per-target chat entry. Keep the normal recipient visibility, source escaping and output for ordinary damage. The common detonation path supplies the context for manual detonation, expiry and concentration loss.

## API Surface

[ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

Use the existing Roll.evaluate result and ChatMessage.create path. Reuse foundry.utils.escapeHTML for source labels. The existing updateActor(actor, changed, options, userId) detonation listener stays outside the presentation change.

Consult the [Foundry community API guide](https://foundryvtt.wiki/en/development/api) for helper and integration patterns.

## Testing Strategy

Extend spell-spheres and damage chat tests to verify shared roll slicing, exact counts and unchanged totals, including positive damage below WS and ordinary damage with no optional context.

Extend E2E-051 to assert the per-target dice detail next to existing raw damage assertions for centre, edge and outside. Check concentration and timeout routes through the shared detonation. Retain the existing numeric falloff assertions.

## Migration and rollback

The change needs no document, compendium or setting migration. Roll back by reverting the implementation and its associated test changes.
