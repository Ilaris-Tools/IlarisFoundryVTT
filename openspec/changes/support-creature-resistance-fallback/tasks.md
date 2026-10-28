## 1. Creature resolution

- [x] 1.1 Verify Actor and DialogV2 against Foundry API docs (v14); check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.2 Resolve supported creature values by exact configured field; expose GM manual result when none exists.
- [x] 1.3 Show missing-field/source details without a fabricated PW or implicit failure.

## 2. Unit Tests

- [x] 2.1 Add exact-skill, missing-data and non-GM cases; preserve character behavior. Do not invent an undocumented equivalent.

## 3. E2E Tests

- [x] 3.1 Add creature resistance E2E with GM manual decision and fixture cleanup.
- [x] 3.2 Run Foundry runtime verification, `npm test` and `npm run lint`; inspect diff and capture evidence.
