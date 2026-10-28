## Context

The resistance handler searches `actor.profan.fertigkeiten` by name. Creatures can lack the configured skill or talent and currently cannot finish the test.

## Decisions

1. Resolve an exact supported creature value through actor data when present.
2. When absent, display the missing field and source effect to the GM and provide an explicit manual success/failure resolution. Never invent a numerical PW or auto-fail.
3. Keep character resistance and subsequent outcome payload unchanged.

## API Surface

Use Foundry v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html). No new Hook. Check `foundry.utils.getProperty`, actor accessors and [community guidance](https://foundryvtt.wiki/en/development/api).

## Risks and Rollback

Do not treat missing data as zero. Keep the GM decision permission-bound. Revert resolver/dialog changes to roll back; no migration.

## Testing Strategy

Unit cases for creature with exact skill, supported equivalent and none. New E2E creature target and GM manual decision with cleanup, plus character regression.
