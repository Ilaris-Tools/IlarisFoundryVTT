## 1. Authoring

- [x] 1.1 Verify against Foundry API docs (v14). Check foundryvtt.wiki for relevant foundry.utils.\* helpers and reuse the existing catalog and form handling.
- [x] 1.2 Implement named suggestions and safe selection persistence for base effects and structured forms.
- [x] 1.3 Update the Ardare tutorial capture and regenerate the journal.

## 2. Unit Tests

- [x] 2.1 Check names, ambiguity, unavailable references and type switching with catalog fixtures.

## 3. E2E Tests

- [x] 3.1 Run the updated E2E-027 source-selection case and the Ardare tutorial capture in the isolated Foundry world. Preserve UUID and type assertions.
- [x] 3.2 Run `npm run pack-all` in the isolated system for the changed journal and verify it loads the refreshed screenshot.
