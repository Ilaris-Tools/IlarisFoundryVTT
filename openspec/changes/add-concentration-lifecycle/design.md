## Design

Record a caster/application id on concentrated artifacts; interruption cleanup deletes only matching effects, summons, Items, Tokens, and Regions. Damage opens the target-owned KO/Willenskraft disturbance check.

## API Surface

Uses [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), Actor/Region embedded APIs, existing roll Hooks, and `foundry.utils.deepClone`.

## Testing Strategy

Unit-test atomic ownership cleanup and damage interruption; E2E caster/owner flows.
