## 1. Implementation

- [x] 1.1 Verify against Foundry API docs (v14).
- [x] 1.2 Check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.3 Add the spell name and retained dice count to each existing sphere damage result. Use the shared sphere path for its sibling spells.
- [x] 1.4 Review the ordering and German labels in the normal user flow.

## 2. Unit Tests

- [x] 2.1 Extend spell-spheres and damage chat tests to verify shared roll slicing, exact counts and unchanged totals, including positive damage below WS and ordinary damage with no optional context.

## 3. E2E Tests

- [x] 3.1 Extend E2E-051 to assert the per-target dice detail next to existing raw damage assertions for centre, edge and outside. Check concentration and timeout routes through the shared detonation. Retain the existing numeric falloff assertions.
- [x] 3.2 Run the affected tests with the isolated Foundry lifecycle and record results.

## 4. Validation

- [x] 4.1 Run applicable unit tests, lint and strict OpenSpec validation.
