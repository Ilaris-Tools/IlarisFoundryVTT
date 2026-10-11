## Context

The damage-type registry already stores key, label and behavior for 14 defaults. The general settings template flattens behavior into text and omits elemental side-effect names. The navigation template and JS duplicate one tab caption.

## Goals / Non-Goals

**Goals:** Improve comparison and setting placement while preserving registry CRUD, keys and setting values.

**Non-Goals:** New damage types, changes to damage processing, theme work or a new settings framework.

## Decisions

1. Build presentation rows in the existing settings context from the configured registry, using the existing `ELEMENTAL_SIDE_EFFECTS` display-name/check-attribute source. Do not infer names by title-casing keys.
2. Render a semantic five-column table/list with bounded chips and responsive wrapping inside cells. Preserve edit/delete actions and all 14 default entries; keep custom entries visible too.
3. Use the `TABS`/context label as the single navigation caption. Move controls next to labels via local layout CSS; remove inline widths. Retain the three existing tabs required by the current settings spec and shown by mockup 06. Add a short introductory hint to the sparse automation tab and group its two controls compactly.
4. Use `data-tooltip` plus accessible labels on icon buttons. The 2026-10-11 screenshot exposed an unreadable light-on-light table header because two global `tr` rules in `scripts/actors/styles/sidebar.css` painted beige over Foundry's dark header. Scope those rules to `.table`, which is used by the current hero-sheet tables, so Foundry's `--table-header-bg-color` and inherited header text can render normally. Do not introduce a system-specific palette or alter the registry rows and actions.

## API Surface

- **Classes:** [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html).
- **Hooks:** No new or changed Hook.
- **Utilities:** Existing setting serialization only; consult [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) and [wiki](https://foundryvtt.wiki/en/development/api) before a new utility.

## Risks / Trade-offs

- [Side-effect mapping absent for custom key] → Show a clear empty/unknown state and keep edit action usable.
- [Sparse automation tab still feels empty] → Use a concise purpose hint and compact group; reassess only with a separate navigation proposal if necessary.
- [Wide list overflows] → Test default settings-window width with all 14 rows.

## Migration Plan

No settings migration. Rollback only templates/context/CSS.

## Open Questions

None blocking. Keep the current automation setting names and tab.

## Testing Strategy

Unit-test display model from registry and side-effect map. E2E checks 14 defaults, six side effects, edit/save/reopen and restored settings state; existing CRUD case remains authoritative. The header capture and rendered foreground/background check verify dark-theme heading legibility.
