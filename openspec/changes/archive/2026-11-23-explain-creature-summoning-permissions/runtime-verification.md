# Runtime Verification: explain-creature-summoning-permissions

**Scope:** `runtime-relevant`

**Status:** `passed`

**World:** `ilaris-e2e-world-v14363-r1`

**Server:** `http://127.0.0.1:30149` (isolated copy of the published baseline)

**Source revision:** Implementation worktree

## Applicability and permission audit

The casting dialog and packed in-game reference change. Current creature summoning resolves a configured compendium source, looks for its source-flagged world Actor, imports it with `Actor.implementation.create` when needed and creates an unlinked Token through `Scene.createEmbeddedDocuments`. The caster's client performs both operations. The older `summoned-actors` design describes GM delegation. The active `creature-summoning` implementation uses direct document APIs. Item summoning calls `targetActor.createEmbeddedDocuments('Item', ...)`, so modifying the recipient is the relevant document permission.

Foundry v14 defaults `ACTOR_CREATE` and `TOKEN_CREATE` to roles 3 and 4 (Assistant GM and GM). The role settings can enable them for players. Actor ownership and compendium visibility remain separate from role permissions. The published German Core 14.364 translation labels them **Akteure erstellen** and **Figuren erstellen** and uses **Nutzer-Rechte** for the settings entry. The detailed beta guide uses those labels and the stable permission keys.

- [Foundry v14 permissions](https://foundryvtt.com/api/v14/variables/CONST.USER_PERMISSIONS.html)
- [Foundry v14 User](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html#haspermission), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#gettokendocument), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html#canusercreate)
- [Foundry users and permissions](https://foundryvtt.com/article/users/), [Foundry community compendium guidance](https://github.com/foundry-vtt-community/wiki.js/blob/main/basics/Compendia.md), [German Core 14.364 release](https://gitlab.com/henry4k/foundryvtt-lang-de/-/releases/14.364)

## Preconditions and UI acceptance

- The packed journal and the code snapshot were copied into a new data directory containing the SHA-256-verified published baseline. The restart portion of validation uses the lifecycle helper with the isolated directory and port.
- Use the baseline GM and player, one isolated player-owned caster and scene Token, and a configured elemental creature with no existing matching world Actor. Snapshot exact permissions, creature pack setting, and pause state.
- In the casting dialog the permission note precedes the creature picker and roll action. A fixed-source spell shows the same note with no creature picker. Capture the player dialog in dark and light mode and inspect layout and readability. The note uses the existing description styling.

## Cases

| Case  | Spec scenario and tasks                                  | Status | Evidence to collect                                                                                                                                                |
| ----- | -------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RV-01 | New reusable creature Actor, tasks 4.1 and 4.2           | `pass` | Tested first import with insufficient and sufficient rights; captured the dialog.                                                                                  |
| RV-02 | Reusing an existing Actor, tasks 4.1 and 4.2             | `pass` | Tested reuse with Token permission and denial without it.                                                                                                          |
| RV-03 | GM present or Item summon, tasks 2.2 and 4.2             | `pass` | Opened the packed journal from the dialog and checked the distinctions. Core labels were corroborated by German Core 14.364.                                       |
| RV-04 | Dialog placement and unchanged picker, tasks 2.1 and 4.2 | `pass` | The GM selected and summoned the Feuerdschinn. `herbeirufung-feuer-picker.png` shows readable text next to the action and immediately before both picker controls. |

The Playwright files are `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning-permissions.spec.ts` (RV-01, RV-02 and journal navigation in RV-03) and `e2e/cases/e2e-035-creature-summoning/e2e-035-creature-summoning.spec.ts` (RV-04). The new test uses page evaluation only for fixture setup, result inspection and cleanup. Its diagnostics attachment captures page errors and separates the two explicitly asserted permission denials from unexpected messages.

## Teardown and current evidence

- The new case deletes the exact IDs of the test caster, its scene Token and its chat messages, plus matching summons for the selected source after confirming the source had no pre-existing imported Actor. It restores permissions, pause state and the creature pack selection through separate cleanup steps. The Player browser context isolates the deterministic dice override.
- Three focused Jest suites passed (93 tests). The seven existing creature-summoning cases and the new player case passed. The first player run exposed expected messages from deliberately denied operations; the rerun scopes their classification to the respective denied phase. Screenshots in both themes were inspected. Evidence: `.tmp/e2e-261120-a7c3/test-results-035-permissions`.
