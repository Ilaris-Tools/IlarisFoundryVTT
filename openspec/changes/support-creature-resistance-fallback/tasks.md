## 1. Creature resolution

- [ ] 1.1 Verify Actor and DialogV2 against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [ ] 1.2 Resolve supported creature values by exact configured field; expose GM manual result when none exists.
- [ ] 1.3 Show missing-field/source details without a fabricated PW or implicit failure.

## 2. Unit Tests

- [ ] 2.1 Add exact-skill, supported-equivalent and missing-data cases; preserve character behavior.

## 3. E2E Tests

- [ ] 3.1 Add creature resistance E2E with GM manual decision and fixture cleanup.
- [ ] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; inspect diff and capture evidence.
