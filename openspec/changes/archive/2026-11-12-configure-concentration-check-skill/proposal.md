## Why

Concentration disturbances currently always use Willenskraft. Worlds with house rules need the GM to select another skill or talent, in the same settings dialog that already offers an alternative ranged-dodge talent.

## What Changes

- Add a GM-editable world setting in **Allgemein**, alongside the existing ranged-dodge alternative, to choose the skill or talent used for concentration disturbance checks. An unset selection retains the current Willenskraft behavior.
- Resolve the chosen entry to the actor's matching skill and, where applicable, talent; use the existing actor-specific roll and modifiers. Show the configured name in the check and any manual fallback instead of labeling every check Willenskraft.
- If the configured entry or matching actor data cannot be resolved, explicitly ask the GM for the Probenwert using the existing fallback; never silently substitute Willenskraft. Preserve positive-damage triggers, wound-based difficulty, independent events, permissions and exact concentration cleanup.
- Preserve the chosen value across ordinary settings saves, honor GM/world permissions and integrate with the existing reset behavior. Existing worlds default to Willenskraft without migration. This extends configuration and modifies the selected check, not the underlying concentration rules.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings`: GM-configurable world-wide concentration check selection in the existing Ilaris settings dialog.
- `concentration-lifecycle`: resolve the configured skill or talent for disturbance checks, including explicit missing-data handling.

## Impact

Likely changes include `scripts/settings/configure-game-settings*.js`, `dialog-editable-settings.js`, `ilaris-settings.dialog.js` and the general settings template; `scripts/effects/concentration-lifecycle.js`, its fallback template and tests. Reuse the ranged-dodge settings and existing skill-dialog infrastructure; do not change the dodge setting. No compendium source changes or new dependency are anticipated.

Foundry v14 API surface: [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) registration/get/set for the world setting; [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html) indexes and [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) documents for selectable entries; [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and existing `updateActor`/`Ilaris.postSkillRoll` hooks for the established fallback and lifecycle; [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) for the existing GM input. Verify exact v14 signatures during implementation. `foundry.utils` and the community wiki must be checked before adding helpers; no new utility is assumed.

## Testing Impact

- Unit tests: default Willenskraft, selected skill and selected talent, actor ownership of a talent vs. unowned talent, unavailable/deleted/ambiguous selection, missing actor data, named GM fallback, reset and permissions. Retain concentration trigger, difficulty, deduplication and success/failure regression assertions.
- E2E: extend the settings UI and concentration tests to select and save an alternative, demonstrate a real check after damage, and exercise missing-entry fallback. Verify the default and reset as well as a player who cannot change a world setting. Use an isolated E2E world, one GM and one player for permission/routing cases, test-owned fixtures and exact cleanup; reuse existing shared settings and concentration helpers where suitable.
- Existing E2E-051 and the settings dialog/reset tests remain regression coverage. No compendium repack is expected unless implementation later changes `_source/` data.

## Proposal Self-Review

- **PASS_WITH_NOTES** — Scope is one world setting and the concentration disturbance path; existing trigger and lifecycle requirements remain in force. The active, completed `trigger-concentration-check-on-any-damage` delta is a dependency and must be reconciled with this delta when syncing specs.
- Affected requirements: settings access/reset and concentration check selection/fallback. Foundry API evidence is linked above; confirm exact types and helper availability at apply time. Tests cover selection, actor data, missing references, permissions, and lifecycle outcomes.
- Migration/rollback: default empty selection preserves current behavior; reverting the code leaves a harmless unused setting. No release-breaking migration is required.
- UI ordering: put the control in **Allgemein** adjacent to ranged-dodge configuration, with its default and missing-entry behavior explained. The existing default/reset workflow applies.
