## 1. Preparation and implementation

- [x] 1.1 Verify the Foundry v14 ClientSettings API and check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [x] 1.2 Change only the skill and talent Advanced pack defaults, preserving base defaults and all saved world settings.
- [x] 1.3 Add the 14.3 Breaking Change notice with explicit no-import marker and regenerate release artifacts.

## 2. Unit Tests

- [x] 2.1 Test actual registered skill and talent defaults and retention of non-Advanced packs in `scripts/settings/_spec_/configure-game-settings.spec.js`.
- [x] 2.2 Verify release parser/generator metadata and settings reset behavior with existing tests.

## 3. E2E Tests

- [x] 3.1 In an isolated world, verify defaults, persistent existing selections and explicit opt-in/out through the GM settings UI, restoring exact settings.
- [x] 3.2 Verify the generated 14.3 notice through the Foundry UI and run relevant existing settings and upgrade-announcement tests without weakening assertions.
- [x] 3.3 Run `npm test` and `npm run lint`, and record isolated runtime verification.
