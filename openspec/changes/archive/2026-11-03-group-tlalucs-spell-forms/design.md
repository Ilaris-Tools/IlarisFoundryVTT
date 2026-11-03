## Context

Tlalucs defines Miasmasphaero and Miasmafaxius but has no exclusive group; the cast dialog presents cramped independent checkboxes.

## Decisions

1. Add one exclusive group to the Tlalucs compendium source, preserving stable form IDs.
2. Reuse the structured-form resolver's group validation. Render forms in a dedicated collapsible row above maneuvers with names, descriptions and effective cast profile.
3. Reject a programmatic dual selection as well as preventing it in the UI.

## API Surface

Use Foundry v14 [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html). No new Hook or utility; consult [community helper guidance](https://foundryvtt.wiki/en/development/api) for collection/cloning patterns.

## UI Acceptance Contract

The cast dialog places a collapsible Zaubermodifikationen row above maneuvers. Expanding it reveals the two Tlalucs forms with their descriptions and effective profile. Radio selection permits at most one form. The collapsed row remains visible in the existing dark-theme dialog without clipping.

## Risks and Rollback

Older owned copies require update before they gain group metadata. Revert source JSON and repack to roll back. Never edit LevelDB directly.

## Testing Strategy

Unit tests cover each form and dual selection. Extend E2E-037 for layout and exclusivity. Run `npm run pack-all` and restart Foundry before E2E.
