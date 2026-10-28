## 1. Combat outcome

- [ ] 1.1 Verify Actor and ActiveEffect against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [ ] 1.2 Pass confirmed-hit/defense outcome to maneuver Pre-Effects after comparison, preserving attack total and avoiding duplicate dispatch.

## 2. Unit Tests

- [ ] 2.1 Add outcome truth table for failed defense, successful defense, critical and fumble.

## 3. E2E Tests

- [ ] 3.1 Extend `e2e-035-maneuver-pre-effects` with full normal attack → failed defense → resistance → Liegend path and successful-defense negative path.
- [ ] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; restore fixtures, inspect diff and capture evidence.
