# Runtime Verification: configurable-roll-situations

**Scope:** runtime-relevant

**Status:** pass

**World:** isolated copy of ilaris-e2e-world-v14363-r1

**Server:** http://127.0.0.1:30158

## Applicability and UI contract

Settings, effect editors and roll dialogs change. The settings catalogue precedes its create controls, situation inputs appear before roll previews, and existing source and suppression details remain visible. Inspect the existing theme. Test world changes must be restored by exact ID and setting.

## Cases

| Case  | Requirement                                                                                 | Status |
| ----- | ------------------------------------------------------------------------------------------- | ------ |
| RV-01 | GM edits the catalogue and creates a custom condition in the effect editor                  | pass   |
| RV-02 | Player selects multiple relevant conditions and sees the same modifier in preview and roll  | pass   |
| RV-03 | Bedächtig applies to MU and Überreden when waiting, parent bonuses match only their targets | pass   |
| RV-04 | Melee/ranged AT, VT and damage conditions preserve attack context                           | pass   |
| RV-05 | Corpofesso, Corpofrigo and stacking retain existing behavior                                | pass   |
| RV-06 | Illustrated journal opens and image links resolve                                           | pass   |

## Preconditions and cleanup

Use the published baseline archive, separate data directory and dedicated port. Capture and restore changed setting values, documents and messages. Confirm runtime screenshots and console diagnostics. The original E2E world was not used for mutation because its actor baseline drifted.

The isolated regression run passed E2E 032, 047, 050 and 031, and the packaged journal test opened both exercise pages and checked image links. E2E 061 created a custom condition through settings, configured an effect and checked MU and Überreden previews, source names and final chat roll as a player. Evidence is under `.tmp/e2e-situations-followup`, `.tmp/e2e-situations-final`, `.tmp/e2e-situative-journal` and `.tmp/e2e-configurable-situations-final3`. E2E 062 verifies actual melee and ranged AT, VT and TP rolls, deselection and attack-to-damage handoff. The final four-case rerun passed under `.tmp/e2e-situations-release-verification`.

Numbered scalable callouts and captions were inspected in the packaged journal in the isolated world. The tutorial E2E checks every image and its callouts; screenshot evidence: `.tmp/e2e-situative-annotations`.
