# Runtime Verification: describe-side-effect-rule-outcomes

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** branch `feature/effect-extension-2`, task worktree before commit

## Applicability

The change alters the rendered GM settings editor and list. Foundry runtime verification is required to confirm visible wording, layout, and unchanged stored values.

## Traceability

| Case  | Requirement scenario                              | Visible behavior                                                                                 |
| ----- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| RV-01 | Six implemented outcomes are distinguishable      | The editor shows six consequence descriptions under Regelwirkung.                                |
| RV-02 | Custom name is separate from selected outcome     | A custom name uses the selected outcome and keeps the existing technical kind after save/reopen. |
| RV-03 | Consequences remain readable in the settings list | All five columns and row actions remain readable at the standard dialog width.                   |

## Preconditions and baseline

- World/user: `ilaris-e2e-world-v14363-r1`, `e2e-gm`.
- World settings: the E2E fixture snapshots `damageTypes`, `sideEffectDefinitions`, and `expandWeaponDamageMultipliers`; it restores their original values after each case.
- Actor baseline: the three previously authorized B03 user documents on actor `CYQ1UdptFXgrF2M0` were backed up with complete `toObject()` sources, temporarily removed through embedded Document APIs to satisfy the world baseline, then restored and verified by ID and all fields except Foundry-generated `_stats` timestamps. Their IDs are `SAYJB2o6TkoBOkyy`, `ctPiv4bXzvosDE33`, and `4urZqyL3vZjK8eNj`. The temporary task backup was removed after verification; the pre-existing `.tmp/b03-user-documents-backup.json` was preserved.
- Lifecycle: `node utils/foundry-lifecycle.mjs Status` confirmed readiness, followed by `Restart` after code/template changes; no compendium source was changed.
- API and wiki checked: Foundry v14 `DialogV2.input`, `ApplicationV2`, `renderTemplate`, `ClientSettings`; community API wiki. No `foundry.utils.*` helper is appropriate for six fixed display descriptions.

## UI acceptance contract

- Surface: side-effect add/edit `DialogV2.input` and General-settings list.
- Editor order: Key, Anzeigename, Regelwirkung, Standard-Prüfattribut. List order: Anzeigename, Regelwirkung, Prüfattribut, Key, Aktionen.
- All six options retain their stored `behaviorKind` values; the list retains visible edit and delete controls.
- Theme: the active dark Foundry theme was checked. The change adds no theme colors or CSS.
- Visual reference: `test-results/e2e-031-damage-type-settin-d18de-ng-the-chosen-behavior-kind-chromium/side-effect-rule-editor.png`, `side-effect-rule-default-list.png`, and `side-effect-rule-list.png` produced by the affected E2E case.

## Cases

### RV-01 — Outcome descriptions in editor

- **Trace:** Six implemented outcomes are distinguishable; tasks 2.1, 3.1, 3.2, 4.1.
- **Status:** passed.
- **Path:** GM opens General settings and chooses Nebeneffekt hinzufügen.
- **Result:** The Regelwirkung select displays the six required consequences, including delayed Wunde, Erschöpfung, two timed markers, Liegend, and manual displacement. Its separate Standard-Prüfattribut field remains visible. No label claims a fixed check difficulty.
- **Evidence:** E2E-031 new case and editor screenshot; browser console/page errors checked by E2E teardown.

### RV-02 — Custom name and stable stored kind

- **Trace:** Custom name is separate from selected outcome; tasks 4.1, 4.2.
- **Status:** passed.
- **Path:** GM creates `Funkenglut`, selects the visible delayed-Wunde consequence, selects MU, saves, reopens, and edits the entry.
- **Result:** List shows the custom name beside `1 Wunde nach 4 eigenen Phasen`; saved JSON contains `behaviorKind: "nachbrennen"`, not the display description, and edit selection resolves to the same technical kind.
- **Evidence:** E2E-031 new case; settings inspected via `page.evaluate` solely to corroborate persisted data. The fixture restores the original settings after the case.

### RV-03 — Readable list

- **Trace:** Consequences remain readable in the settings list; task 3.3.
- **Status:** passed.
- **Path:** GM views the six default side effects and the custom row in the 900-pixel settings dialog.
- **Result:** Long consequences wrap in their cells; the Key, Prüfattribut, and edit/delete buttons are visible. No feature CSS change was needed. The General tab scrolls to lower rows while the settings footer stays in place.
- **Evidence:** E2E-031 default and custom list screenshots and visible-control assertions.

## Teardown record

- Custom `e2e_funkenglut` exists only during the E2E case; its setting snapshot was restored in `afterEach`.
- B03 documents were restored with their original IDs and all gameplay data. Foundry assigned new `_stats.createdTime` and `_stats.modifiedTime` when recreating embedded documents; this is Foundry-generated audit metadata, not effect or item data.
- No task-owned backup remains in `.tmp`; the pre-existing backup remains intact.

## Manual confirmation

No separate manual tester report. Screenshots from the running Foundry world were visually inspected after the passing E2E run.

## Final assessment

- Passed: RV-01, RV-02, RV-03; affected E2E file 6/6 cases, all 90 Jest suites / 1233 tests, lint.
- Failed, blocked, or not run: none within this change's runtime scope.
- Unexpected browser console/page errors: none in the affected E2E suite.
- Conclusion: the GM can distinguish the six rule outcomes while saved side-effect definitions keep their original technical schema and values.
