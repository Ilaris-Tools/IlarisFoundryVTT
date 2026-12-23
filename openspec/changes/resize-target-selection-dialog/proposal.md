## Why

The target picker works on crowded scenes but cannot currently be resized. Players need a larger initial list and the ability to adjust its size to the available display.

## What Changes

- Start the picker at a generous viewport-bounded height comparable to combat dialogs and allow native Foundry window resizing.
- Keep the controls and action buttons accessible while the target list adapts to the resized window.
- Preserve target selection, filters and existing viewport bounds. No persistent data or behavior is removed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `target-selection-usability`: Add a resizable, initially tall target picker.

## Impact

The target picker AppV2 options and CSS change. [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) owns window sizing and resizing. No new Foundry hook or `foundry.utils` helper is assumed.

## Testing Impact

Extend the existing target-picker E2E to resize the real Foundry window and assert list and footer geometry and selection retention. Re-run affected unit and E2E tests; the existing assertions remain intact.

## Proposal Self-Review

**PASS_WITH_NOTES** — Scope is limited to sizing; existing selection and privacy requirements remain applicable. ApplicationV2 API evidence is linked above; verify the exact options during apply. The test strategy exercises the real resize handle. No migration is needed; rollback restores prior options and styles. UI ordering is unchanged: filters and selection summary, scrollable list, persistent actions.
