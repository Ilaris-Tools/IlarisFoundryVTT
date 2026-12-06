## Context

A successful Ignifaxius cast with no target bypasses ballistic defense. The generic Pre-Effect processor then supplies the caster as the recipient, which can inflict fire damage on the caster.

## Goals

Resolve each cast against the recipient defined by its effective target profile.

## Decisions

Read the effective target after resolving the selected spell form. For `selbst`, pass the caster explicitly as the recipient, regardless of the scene selection or targeting setting. A Zone form uses the placement flow. For all automated single-target profiles, validate and pass the same resolved recipient to the applicable effect path. Allow explicitly selecting the caster where the target restrictions permit it. Ballistic profiles use the defense handoff. Non-ballistic profiles use their existing effect and resistance handlers. Validate before posting a roll, spending resources or altering concentration, including the manual success and energy action with targeting enabled. Treat a deleted or unresolved target as a missing recipient. If a valid target disappears after commitment, skip its targeted effects and surface that outcome. With automated targeting disabled, allow the roll and normal cost handling and leave application to the table. Show the missing-target guidance beside the target controls and enforce the check at submission as well.

## API Surface

[Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

The cast validation precedes the existing Ilaris.postAngriff dispatch. That system hook remains the existing handoff and requires no Foundry hook changes. The implementation uses existing target resolution and introduces no Foundry utility.

Consult the [Foundry community API guide](https://foundryvtt.wiki/en/development/api) for helper and integration patterns.

## Testing Strategy

Cover valid, empty, stale and excessive target selections, manual targeting, late recipient disappearance, and changing the effective target by selecting a form. Verify that a self spell reaches the caster with targeting on or off, including when another token is selected.

Extend E2E-042 with empty selection, the manual mode and a selected defender. Check that the caster retains wounds, effects and energy after a blocked cast. Keep the existing successful defense, no-defense and ballistic-zone cases.

## Migration and rollback

The change needs no document, compendium or setting migration. Roll back by reverting the implementation and its associated test changes.
