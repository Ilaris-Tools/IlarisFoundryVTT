# UI Review Implementation

Ten completed OpenSpec changes implement the UI review's [acceptance criteria](acceptance-criteria.md): the initial actor effects tab and nine subsequent UI changes. Their delta specs were synced to the main specs, and the changes were archived on 2026-10-11. The static HTML mockups guided information order and wording; the shipped views use the existing Handlebars templates, Foundry v14 applications, and feature-local styles. German player-facing labels and existing accent colors were retained.

| Area                        | OpenSpec change                       | Runtime evidence                                                                                                         |
| --------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Actor effects tab           | `redesign-actor-effects-tab`          | [verification](../../../openspec/changes/archive/2026-10-11-redesign-actor-effects-tab/runtime-verification.md)          |
| Pre-Effect authoring        | `redesign-pre-effect-authoring`       | [verification](../../../openspec/changes/archive/2026-10-11-redesign-pre-effect-authoring/runtime-verification.md)       |
| Structured spell forms      | `refine-structured-spell-forms`       | [verification](../../../openspec/changes/archive/2026-10-11-refine-structured-spell-forms/runtime-verification.md)       |
| Zone profile editor         | `refine-zone-profile-editor`          | [verification](../../../openspec/changes/archive/2026-10-11-refine-zone-profile-editor/runtime-verification.md)          |
| Combat dialogs              | `refine-combat-dialog-layout`         | [verification](../../../openspec/changes/archive/2026-10-11-refine-combat-dialog-layout/runtime-verification.md)         |
| System settings             | `redesign-system-settings-ui`         | [verification](../../../openspec/changes/archive/2026-10-11-redesign-system-settings-ui/runtime-verification.md)         |
| Active Effect configuration | `redesign-active-effect-config-tabs`  | [verification](../../../openspec/changes/archive/2026-10-11-redesign-active-effect-config-tabs/runtime-verification.md)  |
| Skill roll dialog           | `refine-skill-roll-dialog`            | [verification](../../../openspec/changes/archive/2026-10-11-refine-skill-roll-dialog/runtime-verification.md)            |
| Zone administration         | `refine-zone-administration-ui`       | [verification](../../../openspec/changes/archive/2026-10-11-refine-zone-administration-ui/runtime-verification.md)       |
| Weapon effect sections      | `refine-weapon-sheet-effect-sections` | [verification](../../../openspec/changes/archive/2026-10-11-refine-weapon-sheet-effect-sections/runtime-verification.md) |

## Validation

- `npm install` completed before build/test work. The dedicated `ilaris-e2e-world-v14363-r1` world was restarted and checked through `utils/foundry-lifecycle.mjs` after production edits.
- Final `npm test -- --runInBand --coverage=false`: **81 suites, 1,127 tests passed**.
- Final `npm run lint`: passed. `git diff --check`: passed.
- `openspec validate <change> --strict`: passed for the nine subsequent changes before archiving. The actor effects tab has its own [runtime record](../../../openspec/changes/archive/2026-10-11-redesign-actor-effects-tab/runtime-verification.md).
- Focused Foundry browser runs passed: authoring/zone lifecycle **33/33**; combat regressions **25/25**; skill/dialog/zone administration **7/7**; settings **3/3**; effect configuration **2/2**; weapon enchantments and sheet presentation **2/2**; Pre-Effect buff regression **3/3**; Nachbrennen and effect-row regressions **5/5**. Runs were serialized against the shared world, with fixture cleanup and published-baseline checks.
- [Implementation screenshots](implemented/README.md) are copied from the real Foundry runs. The browser cases also assert saved data, visible actions, and teardown; screenshots alone were not treated as a pass.
- Independent reviewer gate: **PASS_WITH_NOTES**. The reviewer found no high-confidence functional, regression, security or test-integrity blocker in the production, unit and browser-test diffs. The note is the historical weapon-property migration boundary below.

## Findings resolved during validation

- The shared Pre-Effect normalizer initially dropped optional persisted branches. A red save/reopen regression exposed the loss; the implementation now preserves those branches.
- Item ActiveEffect changes now use Foundry v14's string `type` field instead of deprecated numeric `mode` reads. The corresponding legacy expectation was updated to `type: 'add'` while retaining its transfer, flags, item, and value assertions.
- A passive-zone case initially measured a different pre-existing token in the world. The corrected case asserts the exact fixture target and preserves unrelated region membership and effects.
- A Nachbrennen regression left its own casting dialog open before switching to combat. The test now closes and verifies scenario windows during transition and teardown, without forced clicks or weakened outcome assertions.
- Weapon sections were adjusted after real-sheet screenshot review. Both melee and ranged cases check the combined heading, actions, empty property state, and content geometry before and after capture.
- A later settings screenshot exposed pale headings on a beige table header. Two global actor-table stripe selectors had overpainted Foundry's dark header; scoping them to actor `.table` elements restored the theme header. E2E-031 now captures the headings and checks rendered contrast at 4.5:1 or higher.

## Historical validation boundary

The historical weapon-property migration prompt cannot be created from a new modern Item through the v14 Document API: its array schema casts named-object source data before the sheet receives it. Permission, confirmation, cancellation, and source preservation are covered in unit tests. A real pre-schema world remains the appropriate place for a live historical-data check; this does not affect the current mixed-enchantment workflow.

The UI changes are complete and archived. The historical-data check above is a recorded validation limit, not an open task in this UI review.
