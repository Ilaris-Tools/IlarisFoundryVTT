## Why

The skill roll dialog warns even after a valid talent choice, uses opaque talent option names and leaves `Hohe Qualität` out of normal form data. [Review G1–G5](../../../docs/develop/ui-review/index.md), [mockup 08](../../../docs/develop/ui-review/mockups/08-skill-dialog.html) and its [acceptance criteria](../../../docs/develop/ui-review/acceptance-criteria.md#8--fertigkeitsdialog) specify the intended interaction.

## What Changes

- Modify talent option text to explain its rule meaning; show the warning only when no conscious choice was made.
- Give `Hohe Qualität` a `name` and ensure its value reaches submission; present `1W20`/`3W20` with one coherent control pattern.
- Preserve existing select IDs and selectors, roll calculations, current warning color and all other colors.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dice`: Add skill-dialog selection/submission UI requirements.

## Impact

`scripts/skills/templates/dialogs/fertigkeit.hbs` and `scripts/skills/dialogs/fertigkeit.js`. Foundry API: [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html); no new Hook or utility.

## Testing Impact

Unit: cover untouched roll modifiers for each talent state and received high-quality value in existing skill dialog tests. E2E: extend `e2e-006-fertigkeit-wuerfeldialog-profan` and `e2e-019-freie-fertigkeit-dialog` for warning transition, named value and a submitted roll. One GM with a Held that has an applicable talent in `ilaris-e2e-world-v14363-r1`; no extra players. Reuse existing skill-dialog fixture.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Dialog controls and submitted field; no change to dice rules.
- **Affected requirements:** Adds a skill-dialog UI requirement to `dice`.
- **API evidence:** Existing dialog and Roll path inspected; apply verifies v14 API and wiki helper availability.
- **Testing impact:** Assert selected modifier/result and warning transitions, not labels alone.
- **Migration/rollback:** No persistence or migration; revert template/handler together.
- **UI ordering:** Talent choice and warning stay adjacent; quality remains in modifier group. Mockup 08 is structural. The existing `#b8860b` warning color is retained under the review's separate color story.
