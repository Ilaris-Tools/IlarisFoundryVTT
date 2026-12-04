## Why

Players need to know which Foundry permissions the current creature-summoning flow requires before using it. Without them a creature spell can be cast but its creature may not be created.

## What Changes

- Add a discoverable German in-game hint for creature summoning and corresponding beta guidance for players and GMs.
- Explain that creating a Token requires `TOKEN_CREATE`; importing a reusable world Actor also requires `ACTOR_CREATE` when the matching base Actor does not yet exist. State that the GM configures the permissions and that merely having an online GM does not currently delegate this creation.
- Distinguish creature summoning from embedded Item/weapon summoning, which is governed by target Actor modification permissions rather than requiring a new Actor and Token.
- Do not introduce GM delegation or change the permission model. Do not imply that permissions guarantee access to a configured source Actor or valid placement.

## Capabilities

### New Capabilities

- `creature-summoning-permission-guidance`: Accurate in-game and documentation guidance for the current summoning permission requirements.

### Modified Capabilities

None.

## Impact

Likely touches the summon-creature authoring or casting UI, existing beta guide and in-game quick reference. If the journal source changes, pack and restart before runtime testing. Consult [Foundry v14 permissions](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html), [User](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). No new Hook is planned.

## Testing Impact

Check copy for both first import and reuse. Extend focused authoring/help tests and run a real GM/player E2E with missing and available permissions; preserve current behavior and make no assumption that a connected GM performs the creation. Record UI evidence and exact permission/settings cleanup.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is guidance for actual `creature-summoning`, not the older `summoned-actors` design or a new GM delegation. It covers both permission conditions, user-facing discovery, and existing Actor ownership. API evidence and tests are above; verify v14 and wiki helpers at apply time. No migration is needed; revert text for rollback. UI ordering: show the concise hint next to the creature-summoning control or action before it is used, with detail linked from the beta guide. Review the final placement in the existing concrete sheet rather than inventing a new workflow.
