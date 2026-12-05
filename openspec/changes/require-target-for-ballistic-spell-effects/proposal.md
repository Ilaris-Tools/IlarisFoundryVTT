## Why

A successful Ignifaxius cast with no target bypasses ballistic defense. The generic Pre-Effect processor then supplies the caster as the recipient, which can inflict fire damage on the caster.

The same implicit recipient can misapply a non-ballistic single-target spell.

## What Changes

Use the effective spell profile, including the selected form, to determine the recipient. Every single-target spell requires one valid selection when automated targeting is enabled. The player can explicitly select the caster when allowed by the spell. Ballistic spells resolve defense before effects, and non-ballistic spells follow their normal application and resistance rules. A spell with target `selbst` applies to the caster without a selection and ignores unrelated selected tokens. Zone forms use their placement flow. Keep manual resolution available for single-target spells when automated targeting is disabled.

## Capabilities

### Modified Capabilities

- `ballistic-spell-resolution`
- `supernatural-pre-effects`

## Impact

This modifies existing combat behavior or its presentation. Foundry v14 API surface includes [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

The cast validation precedes the existing Ilaris.postAngriff dispatch. That system hook remains the existing handoff and requires no Foundry hook changes. The implementation uses existing target resolution and introduces no Foundry utility.

## Testing Impact

Cover valid, empty, stale and excessive target selections, manual targeting, late recipient disappearance, and self casts with and without unrelated selected tokens. Verify the effective target after changing forms.

Extend E2E-042 with empty selection, the manual mode and a selected defender. Add a non-ballistic single-target cast with no recipient, an explicitly selected caster and a different selected actor. Check that the caster retains wounds, effects and energy after a blocked cast. Keep the existing successful defense, no-defense and ballistic-zone cases. Run in the isolated Foundry v14 E2E world with the normal GM and player identities.

## Proposal Self-Review

**Decision: PASS**

Scope is the shared affected flow. The delta describes the observable behavior and regression cases. The linked v14 APIs and existing call sites establish the integration points. The change needs no persistent data migration. Reverting the implementation restores the previous behavior. The design describes where the player sees the new information or control and how it relates to the existing flow.
