## 1. Implementation

- [x] 1.1 Verify against Foundry API docs (v14).
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.3 Let the defender's owner or GM enter an unmodified Probenwert when the configured value is missing. Restore an actionable chat prompt on cancellation or invalid input.
- [x] 1.4 Review the ordering and German labels in the normal user flow.

## 2. Unit Tests

- [x] 2.1 Cover rating lookup for hero and creature, configured attributes, zero, invalid inputs, dialog cancellation and the at-most-once outcome.

## 3. E2E Tests

- [x] 3.1 Exercise an owned creature without a rating against both an ordinary ranged attack and Ignifaxius. Assert cancel, retry, valid manual PW and decline, plus the existing Akrobatik defense path. Use the existing player and GM fixtures.
- [x] 3.2 Run the affected tests with the isolated Foundry lifecycle and record results.

## 4. Validation

- [x] 4.1 Run applicable unit tests, lint and strict OpenSpec validation.
