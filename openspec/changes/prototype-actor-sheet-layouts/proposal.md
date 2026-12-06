## Why

The current Ilaris Held sheet distributes frequently used actions and status information across a fixed sidebar and several tabs. Standalone HTML previews let players review the new layout, interaction cues, and theme behavior before reviewing a Foundry implementation.

## What Changes

- Create browser-openable HTML mockups for the Held sheet. Show the complete proposed navigation and give the overview, combat, and spellcasting views enough detail to evaluate common play workflows.
- Use semantic HTML and real, consistently named Ilaris CSS classes with a reusable stylesheet for the sheet components. Keep the preview frame, demo controls, and fixture data in separate files or clearly scoped preview styles.
- Design and review light and dark themes using the same component markup and semantic CSS custom properties. Review each theme at normal and compact sheet widths.
- Show relevant detail and empty states with representative German example data. Include a short guide to opening the previews and integrating the classes and theme styles in a future change.

## Capabilities

### New Capabilities

- `actor-sheet-layout-previews` provides standalone, theme-aware Held sheet mockups and a reusable CSS starting point for future Foundry integration.

### Modified Capabilities

None. The existing `actor-sheets` requirements govern the live system.

## Impact

- Add static review artifacts under `docs/develop/actor-sheet-mockups/`. The change is additive and has no runtime installation, migration, or dependency impact.
- Foundry classes, hooks, and utilities touched by the previews are none. [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html) is a reference for future integration only. The future change will align its classes, theme selectors, and variables with the deployed Foundry version.

## Testing Impact

Review the standalone pages in a browser using both themes and representative sheet widths. Runtime unit and Foundry E2E cases retain their current expectations. A later integration change can use `e2e-007-heldensheet-header-sidebar` and `e2e-015-effekte-tab` as regression evidence.

## Proposal Self-Review

**PASS**

- **Scope and requirements.** The design and tasks cover the three preview requirements through standalone views, reusable Ilaris CSS, and both themes. They preserve the boundary around live `actor-sheets` requirements.
- **API evidence.** The official v14 documentation identifies [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html) as the runtime sheet base. The HTML gallery needs no Foundry API. The handoff records the styling and control mapping to verify when that base is used.
- **Testing impact.** The tasks cover browser checks in both themes and widths, including narrow layouts, focus, detail states, and common workflows. Foundry runtime regression work belongs to the integration change.
- **Migration and rollback.** Review artifacts are isolated in their own documentation directory and can be removed as a unit. Actor data and settings require no migration.
- **UI ordering.** The design gives primary actions and current state precedence. In compact Held views, actions precede effects.
