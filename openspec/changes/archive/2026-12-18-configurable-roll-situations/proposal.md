## Why

Situational modifiers already exist, but their fixed catalogue and single-choice skill dialog cannot express simultaneous house-rule conditions or expose them consistently in combat.

## What Changes

- Make the shared situation catalogue world-configurable with stable IDs, searchable names, categories, directed implications and exclusive groups.
- Extend modifier editors and roll dialogs to create, select and resolve relevant conditions for probes, AT, VT and TP while preserving source breakdown and stacking.
- Preserve Bedächtig on every relevant probe while waiting in a Rededuell, alongside existing IDs, Corpofrigo and Bannschwert behavior.
- Add an illustrated in-game tutorial and a disposable manual test protocol.

## Capabilities

### New Capabilities

- `world-situation-catalogue`: World configuration and manual contextual selection across roll dialogs.

### Modified Capabilities

- `contextual-roll-modifiers`: Generalize static situations and skill selection to configured, multiple relevant conditions.

## Impact

Affects settings, ActiveEffect and Pre-Effect editors, skill, supernatural and combat dialogs, modifier resolver, Vorteil source data and tutorial journals. Foundry v14 APIs include [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) and existing `Ilaris.skillDialogStateChanged` hook. Confirm additional hooks and foundry.utils helpers during implementation. Existing behavior is extended and the single-choice UI changes.

## Testing Impact

Add unit cases for graph validation, matching, source stacking and custom settings. Review resolver and skills unit tests and E2E 032 situative Vorteile, 047 Corpofesso, 050 Corpofrigo and 031 stacking for intentional UI changes. Add GM and player E2E cases in an isolated baseline world with transferable effects, target and weapon, exercising preview and final results. Reuse shared session and cleanup helpers.

## Proposal Self-Review

PASS. Scope covers catalogue, roll categories and tutorial. Existing contextual-roll-modifiers requirements change. API evidence is linked above, tests include existing behavior, migration preserves IDs and world data, rollback retains original values, and UI order is defined in design. Variable formulas, post-roll outcomes and hit history remain follow-up work.
