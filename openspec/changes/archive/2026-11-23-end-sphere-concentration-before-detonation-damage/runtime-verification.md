# Runtime verification for Ignisphaero self-damage

**Scope** Runtime-relevant
**Status** Complete
**World** isolated published `ilaris-e2e-world-v14363-r1` baseline on `http://127.0.0.1:30001`
**Source** Implementation worktree

## Applicability and baseline

Detonation changes whether a concentration check appears after the caster takes damage. Both Jest regressions reproduced the reported incorrect application selection before the fix. A caster with only the detonating application gained one wound and received a concentration dialog. Adding an independent application produced a dialog for both application IDs.

The browser fixture uses the published E2E baseline, the caster `HatAlles`, the sphere from the authored Ignisphaero compendium entry, and the existing GM and player clients. The case captures the caster's position and Wunden, preserves the dice source, and tracks fixture documents for teardown by ID. A fresh runtime needs the normal Foundry lifecycle restart for JavaScript changes. Consulted references include the [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html#getCenterPoint), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and [updateDocument](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html) APIs, plus the [community wiki's Actor data and embedded document guidance](https://foundryvtt.wiki/en/development/guides/SD-tutorial/SD08-Creating-HTML-templates-for-your-actor-sheets).

## UI acceptance contract

The existing sphere and concentration dialog layouts apply. The checks below concern whether the concentration dialog is offered.

## Cases

| Case  | Scenario                   | Visible action and expected result                                                                                                    | State corroboration                                                                                                    | Status |
| ----- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------ |
| RV-01 | Caster hit by own sphere   | GM clicks **Detonieren** in the sphere sheet with the caster in the blast. No concentration dialog appears.                           | The caster receives positive damage and the sphere is removed.                                                         | Pass   |
| RV-02 | Other active concentration | The player owner clicks **Detonieren** with the caster in the blast. One concentration dialog appears on the authoritative GM client. | The caster receives damage, the sphere is removed, and the dialog refers only to the independently seeded application. | Pass   |

Both cases extend [E2E-051](../../../e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts). Page evaluation sets up fixtures, inspects document and dialog state, and restores the caster. The cases use the existing browser console error and page-error assertions. The existing sphere action screenshot is collected by the test.

## Evidence and teardown

All 180 focused Jest tests passed after the fix. The initial browser test incorrectly assumed positive damage necessarily causes wounds; it was corrected to assert the actual damage message, and its gridless geometry is checked before the player action. The corrected main E2E-051 scenario passed on 2026-11-19; the five existing concentration scenarios passed in a separate run. The E2E fixture cleans its recorded document IDs, actor state, settings and dice source, and asserts console/page errors. The test captures the existing sphere action, but its temporary screenshot was cleared by subsequent Playwright runs. `npm test` passed 108 suites / 1458 tests before the final focused boundary test; lint passed. The GM-only and player-owner cases used the isolated baseline, not the user's test world.
