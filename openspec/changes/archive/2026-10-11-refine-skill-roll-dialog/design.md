## Context

`fertigkeit.hbs` drives a long-standing skill roll dialog. Current warning text is unconditional, one input lacks a name and W20 selection uses mixed control types. Existing selectors are used by handlers and tests.

## Goals / Non-Goals

**Goals:** Clarify talent meaning, condition warning correctly, submit quality and make die-count selection coherent.

**Non-Goals:** Change talent rules, modifiers, roll formula or the existing warning accent.

## Decisions

1. Keep the talent select and its existing ID. Derive warning visibility from an explicit unchosen sentinel rather than the presence of a valid option; changing to radio controls was considered but would disturb existing selectors.
2. Add `name` to `Hohe Qualität` using the actual handler field key, and verify submit reads it. Avoid parallel DOM-only value reading.
3. Use one coherent W20 selector group while preserving submitted values and existing event selectors. Keep `select[id^="situation-"]` unchanged.
4. Preserve the present warning color as a reviewed exception; no inline style additions or palette changes. Color redesign remains a later story.

## API Surface

- **Classes:** [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).
- **Hooks:** None.
- **Utilities:** No new `foundry.utils.*` helper; check [API](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api) if form conversion needs one.

## Risks / Trade-offs

- [Selector change breaks automation] → Preserve IDs and assert them in E2E.
- [Warning disappears for invalid state] → Unit-test empty, explicit no-talent and valid-talent choices separately.

## Migration Plan

No migration. Rollback template/handler together.

## Open Questions

Confirm whether `Hohe Qualität` is already read via a direct DOM selector; avoid double applying the value after naming it.

## Testing Strategy

Unit-test dialog state and unchanged modifier calculation. E2E chooses talent and quality, submits and verifies result; rerun existing skill dialog cases.
