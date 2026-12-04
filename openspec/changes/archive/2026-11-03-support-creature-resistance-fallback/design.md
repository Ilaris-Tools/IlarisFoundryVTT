## Context

The resistance handler searches `actor.profan.fertigkeiten` by name. Creatures can lack the configured skill or talent and currently cannot finish the test.

## Decisions

1. Resolve an exact configured creature skill through actor data when present. No alternate skill mapping is currently documented, so an absent exact skill proceeds to manual resolution.
2. When absent, display the missing field and source effect to the GM and provide an explicit manual success/failure resolution. Never invent a numerical PW or auto-fail.
3. Keep character resistance and subsequent outcome payload unchanged.

## API Surface

Use Foundry v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html). No new Hook. Check `foundry.utils.getProperty`, actor accessors and [community guidance](https://foundryvtt.wiki/en/development/api).

## UI Acceptance Contract

Clicking the existing resistance chat button opens the ordinary roll dialog when the creature has the exact skill. Without it, the GM sees a modal naming the creature, missing skill and source spell, with distinct success and failure buttons and no invented PW. A non-GM receives a warning and can retry after a GM takes over. Inspect the existing dark-theme dialog for readable text and unclipped actions.

## Risks and Rollback

Do not treat missing data as zero. Keep the GM decision permission-bound. Revert resolver/dialog changes to roll back; no migration.

## Testing Strategy

Unit cases for an exact skill, missing data and non-GM access; do not substitute an undocumented equivalent. New E2E creature target and GM manual decision with cleanup, plus the existing character regression.
