## 1. Architecture

- [x] 1.1 Verify the Foundry v14 API and check foundryvtt.wiki for relevant foundry.utils helpers.
- [x] 1.2 Reuse the existing AI request and review infrastructure for Vorteil sheets and transferable effects.
- [x] 1.3 Validate targets, values and configured situation/skill references and expose unsupported portions as manual.
- [x] 1.4 Preserve existing effects across cancellation, failure, retries and selective acceptance.
- [x] 1.5 Support the existing situation catalogue and integrate configured situations when available.

## 2. Illustrated tutorial

- [ ] 2.1 Add a discoverable German in-game journal walkthrough with real screenshots, callouts and an exercise covering AI configuration, generation, review and roll verification. Screenshots and exercises are present; image callout overlays remain to be added.
- [x] 2.2 Verify screenshots, links and instructions in Foundry and run npm run pack-all after compendium source changes.
- [x] 2.3 Keep the disposable manual-test.md aligned with the implementation.

## 3. Unit Tests

- [x] 3.1 Add Vorteil AI proposal and validation tests for supported, ambiguous, malformed and partial responses, acceptance and failure.
- [x] 3.2 Regression-run existing spell and maneuver AI request and review tests.

## 4. E2E Tests

- [x] 4.1 Add a deterministic GM authoring and player roll test with an external API boundary mock and isolated baseline world.
- [x] 4.2 Verify cancel, unsupported rule disclosure, selective acceptance and preservation of existing effects through the visible UI.
