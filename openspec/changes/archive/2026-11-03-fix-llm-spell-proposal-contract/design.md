## Context

The prompt demonstrates `avoidTest.enabled: false` but validation rejects that object. The generator is placed inside Automation although it proposes the whole spell.

## Decisions

1. Omit `avoidTest` entirely when no independent resistance is described; emit an enabled object only for a real resistance rule. The prompt examples must pass the same validator as a live response.
2. Give the model context for configured damage-type side effects and the spell's existing ballistic profile, without claiming unsupported write capabilities.
3. Move the generator action after standard spell settings and before Automation. Keep preview and selective acceptance unchanged.

## API Surface

Use Foundry v14 [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) and [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html). No Hook changes. Check existing `foundry.utils.deepClone` and `getProperty` use and [community helper guidance](https://foundryvtt.wiki/en/development/api) before adding utilities.

## UI Acceptance Contract

On the spell's Pre-Effects tab, the GM-only generator action sits after the standard spell settings and before the Automation section. The preview and acceptance controls retain their existing order. The player sees no generator action. Inspect the rendered dark-theme sheet for visibility and clipping.

## Risks and Rollback

Do not infer a separate resistance from Nachbrennen. Invalid responses leave Item data untouched. Revert prompt, validation and template changes to roll back; no data migration.

## Testing Strategy

Unit tests feed prompt examples to the validator and assert Ignifaxius has no `avoidTest`. Extend E2E-059 for action placement, safe rejection and unchanged Item on cancel. Use GM and player in the test world.
