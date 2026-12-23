## Context

The picker currently uses automatic height and a viewport cap; unlike `CombatDialog`, it is not resizable. Its flex layout must use the actual available height when the user resizes the window.

## Goals / Non-Goals

Give the picker a substantial initial height within the viewport and enable Foundry's native resize control. Preserve the existing controls, selection and filtering. Do not persist window size or change combat logic.

## Decisions

Use the existing AppV2 `window.resizable` option. Set the initial height from the available viewport, capped so the window stays visible; use flex sizing so the list receives remaining space on resize. Keep the existing viewport maximum. Alternatives of an unbounded auto-height or an independent custom resize implementation do not meet the requirements as well.

## API Surface

Use [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) positioning and the documented window resize option. No hooks or `foundry.utils.*` helpers are added. Check the [community API guide](https://foundryvtt.wiki/en/development/api) for relevant helpers.

## Risks / Trade-offs

Small viewports can constrain the target list; keep action controls visible and verify real resize gestures. No migration is necessary; reverting the code restores the previous window size.

## Testing Strategy

Extend E2E 049 through the real combat dialog: resize smaller and larger with the Foundry handle, verify list geometry, footer reachability and retained selection; preserve existing test assertions. Run existing picker unit tests and inspect a screenshot.
