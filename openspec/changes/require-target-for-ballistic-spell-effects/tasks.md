## 1. Implementation

- [x] 1.1 Verify against Foundry API docs (v14).
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.3 Resolve the effective target mode before validating or dispatching a cast. Use the caster explicitly for `selbst`, placement for Zones and a valid selected recipient for every automated single-target cast. Apply the established ballistic or non-ballistic resolution. Keep manual resolution available when automated targeting is disabled.
- [x] 1.4 Review the ordering and German labels in the normal user flow.

## 2. Unit Tests

- [x] 2.1 Cover valid, empty, stale and excessive target selections, manual targeting, late recipient disappearance, and effective target changes from a selected form. Verify self application with and without unrelated selections.

## 3. E2E Tests

- [x] 3.1 Extend E2E-042 with empty selection, the manual mode and a selected defender. Check that the caster retains wounds, effects and energy after a blocked cast. Keep the existing successful defense, no-defense and ballistic-zone cases.
- [x] 3.2 Run the affected tests with the isolated Foundry lifecycle and record results.
- [x] 3.3 Verify a genuine self spell with empty and unrelated scene selections. Assert its effects reach the caster in both cases.
- [x] 3.4 Verify non-ballistic single-target casting with an empty selection, an explicitly selected caster and another selected actor. Assert the existing resistance path when configured.

## 4. Validation

- [x] 4.1 Run applicable unit tests, lint and strict OpenSpec validation.
