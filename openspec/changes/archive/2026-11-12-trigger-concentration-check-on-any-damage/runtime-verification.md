# Runtime Verification: trigger-concentration-check-on-any-damage

**Scope:** runtime-relevant

**Status:** complete

**World:** ilaris-e2e-world-v14363-r1 (isolated copy)

**Server:** http://127.0.0.1:30000

## Traceability and cases

| Case  | Requirement / task                                | Status | Required observation                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----- | ------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Positive subthreshold damage; task 3.1            | pass   | E2E-051 exercised visible melee attack and damage below WS\*, and observed the difficulty-16 prompt without a wound. On 2026-11-11 it passed with warning and error diagnostics after removing the baseline weapon's invalid `Test` property within the fixture and restoring its snapshot afterward.                                                                                                                              |
| RV-02 | Failure cleanup; task 3.2                         | pass   | E2E-051 fails the visible check and verifies one detonation and cleanup.                                                                                                                                                                                                                                                                                                                                                           |
| RV-03 | Distinct damage events; task 3.2                  | pass   | E2E-051 applies a second positive event while the first dialog remains open and verifies a second visible prompt. Duplicate delivery remains covered by unit tests.                                                                                                                                                                                                                                                                |
| RV-04 | Missing Willenskraft fallback                     | pass   | E2E-051 passed visible melee damage followed by the GM's PW input and difficulty-16 roll for success and failure. The successful check preserved the concentration effect; the failed check removed it. A separate two-client case visibly casts Fulminictus from a player-owned actor against a target the player does not own, verifies the GM input and wound-dependent difficulty, and confirms failure removes concentration. |
| RV-05 | Cancel GM input; task 5.3                         | pass   | E2E-051 visibly closes the GM input after damage, verifies the manual-resolution warning and no skill dialog, and confirms the concentration effect remains. The sole console warning is the same expected notification; fixture cleanup and canonical baseline passed.                                                                                                                                                            |
| RV-06 | Separate hits with missing Willenskraft; task 5.3 | pass   | E2E-051 applies two damage rolls through the visible combat control while the first GM input remains open. Two distinct inputs appear. Closing both reports both manual resolutions and leaves concentration intact; cleanup and baseline passed.                                                                                                                                                                                  |

## Environment and blocker

The lifecycle helper started the isolated E2E copy. E2E-051 passed with the separate-hit assertion. On 2026-11-11 the visible melee tests passed all three cases (normal skill, fallback success and fallback failure) with warning and error diagnostics after the fixture excluded the invalid baseline weapon property and restored the original actor snapshot. All cases ran serially and checked the canonical baseline after cleanup. A first rerun failed because the test inspected only a Token object, while the scene-aware resolver now returns a TokenDocument; the inspection was corrected to check the actual actor-link field in either representation.

The isolated listener on port 30000 was verified as PID 26200 with the isolated data path before the helper's explicit-PID stop. The helper initially reported a stop timeout; independent process, port and helper Status checks afterward confirmed that PID 26200 had exited and the port was unreachable. After the helper correction, a second verified explicit-PID stop completed successfully.

The two-client spell case passed with no browser diagnostics. Its isolated fixture changes the copied spell's unconfigured TRUE_DAMAGE type to PROFAN, supplies the caster's resources, and temporarily removes the baseline weapon's invalid property before player login; the original weapon properties and settings are restored and the baseline checked afterward. This case tests routed spell damage and GM fallback, not the unconfigured TRUE_DAMAGE behavior.

## UI acceptance

The GM input and Willenskraft dialogs were captured in `evidence/gm-pw-input.png` and `evidence/gm-check.png` and visually inspected. The input label, action, roll options and difficulty are visible in their intended order without clipping. No theme-specific change was requested.

## Final assessment

Subthreshold failure, separate-hit prompts, cleanup, both GM fallback outcomes, and the player-to-GM spell path against an unowned target passed without unexpected browser diagnostics. Other cross-client combinations, including synthetic tokens in another scene, remain covered by unit tests rather than this runtime case.
