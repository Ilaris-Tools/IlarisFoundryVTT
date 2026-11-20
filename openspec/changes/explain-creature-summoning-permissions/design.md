## Context

The current generic creature-summoning path imports or reuses a world Actor and directly creates an unlinked Token from the executing client. It does not use the existing GM-request route for Zones or detonatable spheres. Item summoning instead creates embedded documents on the recipient.

## Goals / Non-Goals

**Goals:** A concise, findable and accurate explanation for players and GMs before they attempt creature summoning, plus detailed beta guidance.

**Non-Goals:** Change permissions, automatically elevate users, delegate summoning to a GM, alter spell costs, or conflate Item and creature creation.

## Decisions

1. Add an in-game German hint on the creature-summoning authoring/action surface near the actual summon configuration or action, before it is used. Link to fuller guidance where available. Do not make the hint a warning that falsely implies all summons necessarily create a new world Actor.
2. Explain `TOKEN_CREATE` for token placement and `ACTOR_CREATE` when the reusable base Actor must first be imported. A GM can configure permissions; an online GM does not currently perform the operation on the player's behalf. Explain that configured source access, scene availability and placement remain separate conditions. Distinguish Item summoning and Actor ownership.
3. Update the existing beta guide and in-game quick reference rather than creating an isolated new help system. If the journal source changes, run pack-all and restart before E2E. Respect existing document links and German domain labels.

## API Surface

Verify [User permissions](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html), [User](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and relevant community wiki guidance; no new Hooks or `foundry.utils.*` helper is expected.

## UI Acceptance Contract

The hint appears inside or immediately adjacent to the creature-summoning configuration/action, before confirmation and without obscuring existing controls. It names Token creation and conditional Actor import; further detail is discoverable from the in-game reference and guide. Existing sheet ordering remains intact, and the text is readable in supported themes.

## Testing Strategy

Review actual configured world roles and use player/GM runtime fixtures to check first import, reuse and missing permission messages without changing the existing permission behavior. Validate the rendered hint, source access guidance and quick-reference links; preserve settings and documents. Add focused data/UI tests only where needed and keep existing E2E coverage.

## Risks / Trade-offs

The existing `summoned-actors` main spec reflects an older implementation and is not evidence that current creature summoning is GM-delegated. Guidance must be checked against the running implementation and existing `creature-summoning` spec. Do not represent changing role permissions as mandatory when the base Actor already exists and the particular permission is not needed.
