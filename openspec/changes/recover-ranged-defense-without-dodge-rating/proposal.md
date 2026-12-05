## Why

The ranged defense handler disables the chat prompt before it resolves the defender's rating. A creature without the configured Akrobatik or Athletik value receives a warning and cannot reopen the roll or decline defense.

## What Changes

Let the defender's owner or GM enter an unmodified Probenwert when the configured value is missing. Restore an actionable chat prompt on cancellation or invalid input.

## Capabilities

### Modified Capabilities

- `combat`

## Impact

This modifies existing combat behavior or its presentation. Foundry v14 API surface includes [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html).

The existing renderChatMessageHTML(message, html, context) listener binds the chat controls. Retain the same listener and shared defense handler. Use DialogV2.wait and ChatMessage.create through the current roll flow. Use ClientSettings.get for the existing dodge setting. Introduce no Foundry utility or new world setting.

## Testing Impact

Cover rating lookup for hero and creature, configured attributes, zero, invalid inputs, dialog cancellation and the at-most-once outcome.

Exercise an owned creature without a rating against both an ordinary ranged attack and Ignifaxius. Assert cancel, retry, valid manual PW and decline, plus the existing Akrobatik defense path. Use the existing player and GM fixtures. Run in the isolated Foundry v14 E2E world with the normal GM and player identities.

## Proposal Self-Review

**Decision: PASS**

Scope is the shared affected flow. The delta describes the observable behavior and regression cases. The linked v14 APIs and existing call sites establish the integration points. The change needs no persistent data migration. Reverting the implementation restores the previous behavior. The design describes where the player sees the new information or control and how it relates to the existing flow.
