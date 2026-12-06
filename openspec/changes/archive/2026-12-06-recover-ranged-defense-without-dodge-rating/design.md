## Context

The ranged defense handler disables the chat prompt before it resolves the defender's rating. A creature without the configured Akrobatik or Athletik value receives a warning and cannot reopen the roll or decline defense.

## Goals

Resolve ordinary ranged attacks and ballistic spells through the shared defense path when the defender lacks a prepared dodge rating.

## Decisions

Resolve the existing configured talent, skill or attribute before committing the prompt. Give explicit attribute settings their own path for creatures. Keep a real zero distinct from a missing or invalid value. Put a required numeric base PW field ahead of the normal roll and modifier controls when a manual value is needed. Use one transient in-progress state per request while the dialog is open, and restore the pending prompt, including Nicht verteidigen, on cancel, window close or pre-roll failure. Commit once on a valid roll or an explicit decline, forwarding the existing outcome to both the ballistic and armed-effect paths. Check the existing defender authorization before offering the input and keep the entered base PW identifiable in the roll result.

## API Surface

[Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html).

The existing renderChatMessageHTML(message, html, context) listener binds the chat controls. Retain the same listener and shared defense handler. Use DialogV2.wait and ChatMessage.create through the current roll flow. Use ClientSettings.get for the existing dodge setting. Introduce no Foundry utility or new world setting.

Consult the [Foundry community API guide](https://foundryvtt.wiki/en/development/api) for helper and integration patterns.

## Testing Strategy

Cover rating lookup for hero and creature, configured attributes, zero, invalid inputs, dialog cancellation and the at-most-once outcome.

Exercise an owned creature without a rating against both an ordinary ranged attack and Ignifaxius. Assert cancel, retry, valid manual PW and decline, plus the existing Akrobatik defense path. Use the existing player and GM fixtures.

## Migration and rollback

The change needs no document, compendium or setting migration. Roll back by reverting the implementation and its associated test changes.
