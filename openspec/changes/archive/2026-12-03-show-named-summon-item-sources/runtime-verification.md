# Runtime verification

## UI acceptance

The Art selector remains above Quelle. The field shows the selected Item name, and the datalist contains only compatible entries in configured compendiums. Duplicate labels identify the pack and type. Unavailable saved sources remain visible by name when a name is cached, with an explicit hint.

## Evidence

- The isolated E2E baseline on port 30152 was restarted with the new sheet and templates. E2E-027 passed, including a named weapon selection, clearing the reference after switching to Gegenstand, and persisting and reopening the named item selection with its original UUID.
- The tutorial authoring case passed. The original Ardare UUID-only entry opened as Armalion, the item could be switched by name, and the new stored UUID and name agreed after saving. The capture from this run replaced the tutorial's old UUID screenshot.
- The focused unit cases passed for qualified duplicates, unchanged existing selections, missing catalogs, invalid text, clearing and source-kind switching.
- Repacked the isolated journal. Its Playwright test passed and loaded all 34 images, including the refreshed item-source screenshot. No manual test world was changed.
- 111 unit suites and 1,513 tests passed. Lint, generated journal consistency and strict OpenSpec validation passed.
