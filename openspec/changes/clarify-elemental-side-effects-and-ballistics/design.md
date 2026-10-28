## Context

Feuer applies Nachbrennen through damage-type configuration. An older owned Ignifaxius also explicitly selects Nachbrennen and can request a second resistance. Ballistic behavior is stored but hidden; applied Nachbrennen lacks useful explanation.

## Decisions

1. Show the damage type's inherited side effect beside the damage change. Label selectable side effects as independent effects and warn on redundant selection.
2. De-duplicate a side-effect ID per hit at resolution, including stale owned Items; retain valid standalone no-damage effects.
3. Expose the stored ballistic flag and defense profile in the spell sheet and cast summary.
4. Display Nachbrennen rule text and remaining owner-turn window from existing lifecycle data.

## API Surface

Use Foundry v14 [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html). No new Hook. Check existing `foundry.utils.getProperty`/`deepClone` and [community guidance](https://foundryvtt.wiki/en/development/api).

## Risks and Rollback

Keep standalone side effects and existing damage-type settings. Do not rewrite all owned Items. Revert logic/UI to roll back.

## Testing Strategy

Unit tests cover automatic, standalone and duplicate Nachbrennen. Extend E2E-042/043 for stale owned copy, one prompt, visible ballistic state and Nachbrennen details. Restore fixtures.
