# Runtime Verification: resize-target-selection-dialog

- **Scope:** runtime-relevant Foundry dialog sizing
- **Status:** complete
- **World:** isolated published `ilaris-e2e-world-v14363-r1` baseline on port 30001
- **UI contract:** a substantial initial height bounded to the viewport, resizable native Foundry window, filters and selection summary above a growing or shrinking scrollable list, and accessible actions below it. Existing selection and filter behavior remain unchanged.
- **API:** [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) positioning and native resize control; see [community API guide](https://foundryvtt.wiki/en/development/api).

| Case  | Trace                             | Status | Evidence                                                                                                                                                                                                                                         |
| ----- | --------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| RV-01 | Initial size and native resize    | pass   | E2E 049 through actor sheet and combat dialog; resize both ways, check list, footer and selection. Screenshot reviewed at `.tmp/target-picker-resize.png`; Foundry's expected 900×600 minimum-resolution warning overlays the top of the window. |
| RV-02 | Existing crowded target selection | pass   | E2E 049 existing search, filters, multiple selected targets and target synchronization.                                                                                                                                                          |

The test uses case-owned token IDs and restores targets and settings. The existing running world on port 30000 is not modified.

Five targeted unit tests and `npm run lint` passed. Foundry captures a resize pointer on its first move and throttles updates by animation frame; the E2E drag starts inside the handle and advances by frames. An initial unrealistic pointer jump left the handle before capture and failed, so the interaction was corrected without weakening the size or selection assertions.
