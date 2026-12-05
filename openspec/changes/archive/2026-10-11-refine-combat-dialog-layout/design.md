## Context

Melee, ranged and supernatural dialogs share presentation patterns but different inputs. The two-column layout and result accents are already useful. A UI-only edit must keep field names and roll/action dispatch intact.

## Goals / Non-Goals

**Goals:** Localize labels, group related controls, use semantic buttons, correct summary labels and independent MR visibility.

**Non-Goals:** New maneuvers, altered attack/damage formulas or color changes.

## Decisions

1. Keep separate feature templates; extract only a small shared hint/section partial if duplication warrants it. A wholesale dialog rewrite would increase regression risk.
2. Map Foundry roll-mode values to German display labels in context while retaining submitted values. Check `game.i18n` first; do not translate the storage value.
3. Move MR outside the target-dependent container and separate `Bannung` into a labeled field group. Use native `<details>`/heading for maneuver disclosure if current handlers tolerate it.
4. Replace clickable summary `div` with `<button type="button">` preserving `data-action` and data attributes. Rename the spell card's styling hook through an alias during transition to retain its violet accent.

## API Surface

- **Classes:** [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) if used by the current dialog, [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).
- **Hooks:** None introduced.
- **Utilities:** None anticipated; inspect [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api) before adding a helper.

## Risks / Trade-offs

- [Button conversion changes form submission] → Explicit `type="button"` and test action dispatch.
- [Class rename changes colors] → Preserve existing selector styling and screenshot comparison.
- [Localization mismatch] → Keep option values and test selected roll mode in submitted data.

## Migration Plan

No migration. Revert templates and any related selector/handler change together.

## Open Questions

Confirm whether Foundry supplies every needed German roll-mode label in the current language pack; fill gaps locally only.

## Testing Strategy

Spy on existing dialog handlers in unit tests where appropriate; preserve combat outcome assertions. E2E covers rendered labels, independent MR and a completed attack/spell roll in the standard world.
