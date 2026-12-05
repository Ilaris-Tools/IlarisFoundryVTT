## Purpose

End-to-end testing infrastructure with Playwright, 21 test cases, shared fixtures, and browser channel configuration.

## Requirements

### Requirement: Playwright test infrastructure

The system SHALL use Playwright for end-to-end testing with a shared fixture that handles Foundry login, world join, and helper utilities.

#### Scenario: Test fixture logs into Foundry

- **WHEN** a Playwright test runs with the shared Foundry fixture
- **THEN** the fixture SHALL navigate to the Foundry URL, log in, and join the configured world before the test begins

#### Scenario: Browser channel configured per platform

- **WHEN** running tests on Windows
- **THEN** Playwright SHALL use Microsoft Edge as the browser channel (required: Foundry V14 rejects bundled Chromium < 146)

#### Scenario: Browser channel configured for non-Windows

- **WHEN** running tests on macOS or Linux
- **THEN** Playwright SHALL use Google Chrome as the browser channel

#### Scenario: Browser channel override

- **WHEN** `PLAYWRIGHT_CHROMIUM_CHANNEL` environment variable is set
- **THEN** Playwright SHALL use the specified channel regardless of platform

### Requirement: Test execution model

The system SHALL run E2E tests sequentially with one worker. It SHALL use headed browser mode for local contributor execution by default and support an explicit headless CI mode. Both modes SHALL retain video and screenshot evidence on failure.

#### Scenario: Sequential execution

- **WHEN** E2E tests run
- **THEN** only one test SHALL execute at a time (`workers: 1`)

#### Scenario: Local visible browser

- **WHEN** E2E tests run without the explicit CI headless mode
- **THEN** Playwright SHALL use a visible browser (`headless: false`)

#### Scenario: CI headless browser

- **WHEN** E2E tests run with the explicit CI headless mode
- **THEN** Playwright SHALL use a headless browser (`headless: true`)

#### Scenario: Video and screenshot on failure

- **WHEN** a test fails
- **THEN** Playwright SHALL capture a video and screenshot of the failure

### Requirement: Test case structure

Each E2E test case SHALL consist of a Playwright `.spec.ts` file. The canonical test specification SHALL be the corresponding scenario in `openspec/specs/<capability>/spec.md`. The `testfall.md` file is deprecated for new test cases and SHALL NOT be created going forward. Existing `testfall.md` files are retained for reference.

#### Scenario: Spec file contains Playwright test with spec reference

- **WHEN** looking at an E2E test case directory
- **THEN** it SHALL contain a `.spec.ts` file with the Playwright test implementation that references the spec scenario it implements via a JSDoc `@spec` tag

#### Scenario: Testfall no longer created for new cases

- **WHEN** creating a new E2E test case
- **THEN** no `testfall.md` file SHALL be generated; the spec scenario in `openspec/specs/` serves as the test specification

#### Scenario: Existing testfall files retained

- **WHEN** existing E2E test case directories contain `testfall.md` files
- **THEN** those files SHALL be retained as-is for reference

### Requirement: E2E Spec Generator agent

The system SHALL provide an E2E Spec Generator agent, refactored from the E2E Testfall Assistant, that takes a spec scenario as input and generates a `.spec.ts` skeleton file. The agent SHALL follow mandatory quality rules that prevent known anti-patterns.

#### Scenario: Agent accepts spec scenario as input

- **WHEN** invoking the E2E Spec Generator
- **THEN** it SHALL accept a spec scenario reference (capability name and scenario name) as its primary input instead of conducting an 11-step intake

#### Scenario: Agent asks essential environment questions

- **WHEN** the E2E Spec Generator runs
- **THEN** it SHALL ask only essential questions: which players are needed, which world to use, and whether any shared fixtures or helpers should be promoted to `e2e/shared/`

#### Scenario: Agent generates valid Playwright spec skeleton

- **WHEN** the E2E Spec Generator completes
- **THEN** it SHALL produce a `.spec.ts` file that uses the existing shared fixtures (`foundry.ts`), follows existing E2E test patterns, and includes a `@spec` JSDoc tag linking to the canonical spec scenario

#### Scenario: Research phase copies patterns from existing tests

- **WHEN** the E2E Spec Generator begins generating a test
- **THEN** it SHALL find at least 2 existing `.spec.ts` files in the same feature area under `e2e/cases/` and extract their wait patterns, click patterns (including `dispatchEvent` fallback), and assertion patterns verbatim for reuse

#### Scenario: Playwright fixture isolation

- **WHEN** the E2E Spec Generator generates a test
- **THEN** it SHALL use Playwright's built-in fixture isolation (`test('name', async ({ page }) => { ... })`) and SHALL NOT create shared mutable state objects or `as never` type casts; for multi-test case files it SHALL follow the per-file session reuse requirement (single session in `beforeAll`, closed in `afterAll`) instead of a per-test `page` fixture

#### Scenario: Predicate-based waits

- **WHEN** the E2E Spec Generator writes wait logic
- **THEN** it SHALL use predicate-based waits (`waitForFunction`, `expect().toBeVisible()`, `waitForSelector`) and SHALL NOT use fixed-duration `waitForTimeout` calls

#### Scenario: AppV2 click fallback

- **WHEN** the E2E Spec Generator writes a click on a Foundry AppV2 dialog element
- **THEN** it SHALL include a `page.evaluate(() => node.dispatchEvent(new MouseEvent('click', ...)))` fallback after the primary click, following the pattern from existing tests (e.g., e2e-001, e2e-010)

#### Scenario: Exact message count assertions

- **WHEN** the E2E Spec Generator writes chat message verification logic
- **THEN** it SHALL assert exact message counts (`=== baseline + expected`) rather than loose greater-than checks (`> beforeCount`)

#### Scenario: Post-generation verification checklist

- **WHEN** the E2E Spec Generator has produced a `.spec.ts` file
- **THEN** it SHALL run a verification checklist: no shared mutable state, no `waitForTimeout`, has `dispatchEvent` fallback, uses exact message counts, uses Playwright fixture isolation, uses predicate-based waits — and SHALL fix any violations before presenting the output

### Requirement: Spec scenario to E2E test traceability

E2E test files SHALL reference the spec scenario they implement using a structured comment format.

#### Scenario: Spec reference in test file header

- **WHEN** viewing an E2E `.spec.ts` file
- **THEN** it SHALL contain a JSDoc header with `@spec` pointing to the capability spec file and `@scenario` naming the specific scenario

#### Scenario: E2E environment context in test comments

- **WHEN** an E2E test requires specific environment setup
- **THEN** the `.spec.ts` file SHALL document the required players, world, and any special setup in comments at the top of the file

### Requirement: Test coverage

The system SHALL have E2E test coverage for all major features.

#### Scenario: Combat dialog tests exist

- **WHEN** checking E2E test coverage
- **THEN** test cases SHALL exist for melee attack (e2e-001), ranged attack (e2e-008), supernatural dialog (e2e-009), targeting/defense/damage (e2e-010), and multiplayer (e2e-011)

#### Scenario: Sheet and UI tests exist

- **WHEN** checking E2E test coverage
- **THEN** test cases SHALL exist for hero sheet (e2e-007), inventory (e2e-013), effects tab (e2e-015), notes tab (e2e-018), and supernatural tab (e2e-014)

#### Scenario: Skill and maneuver tests exist

- **WHEN** checking E2E test coverage
- **THEN** test cases SHALL exist for skill dialog (e2e-006), free skill dialog (e2e-019), maneuvers (e2e-003, e2e-017), and mounted combat style (e2e-012)

#### Scenario: Migration and import tests exist

- **WHEN** checking E2E test coverage
- **THEN** test cases SHALL exist for XML import (e2e-016) and legacy type migration (e2e-020)

### Requirement: Test helpers and fixtures

The system SHALL provide shared test helpers for XML integrity validation and Foundry-specific interactions.

#### Scenario: XML integrity validator available

- **WHEN** an XML import test runs
- **THEN** the `xml-integrity-validator.ts` fixture SHALL be available to validate imported XML structure

#### Scenario: Foundry globals declared

- **WHEN** TypeScript compilation runs for test files
- **THEN** Foundry global types SHALL be available via `foundry-globals.d.ts`

### Requirement: Combat target-selection synchronization coverage

The combat E2E baseline SHALL prove that selecting a target in the target-selection dialog synchronizes the selected Token into the current user's Foundry target set.

#### Scenario: Dialog target is a Foundry target

- **WHEN** the user selects a Token in the combat target-selection dialog and submits it
- **THEN** the Token SHALL be present in `game.user.targets`
- **AND** the downstream combat flow SHALL use that selected target

### Requirement: Per-file session reuse

Multi-test E2E case files SHALL reuse a single Foundry session per file: the login SHALL happen once in `beforeAll` (shared page via `browser.newPage()`), and the session SHALL be closed in `afterAll`. State modified between/within tests SHALL be restored (snapshots, settings, chat) so test semantics remain equivalent; the sequential execution model (`workers: 1`) stays unchanged. Before each case, declared mutable prerequisites SHALL be checked against the canonical E2E baseline or verified test-owned resources, not inferred from a fresh snapshot of possibly dirty state.

#### Scenario: Multi-test file shares one session

- **WHEN** a case file contains more than one test
- **THEN** the file SHALL log in once (`beforeAll`) and reuse the page across its tests (`afterAll` closes it)
- **AND** per-test cleanup SHALL restore mutated actor/setting/chat state

#### Scenario: Single-test file keeps simple setup

- **WHEN** a case file contains exactly one test
- **THEN** it SHALL keep the current per-test login (no reuse wrapper needed)

#### Scenario: Reused session starts from declared clean state

- **WHEN** a case begins in a reused Foundry session
- **THEN** it SHALL verify its declared mutable prerequisites before the action and report any unexpected Actor field, embedded document, setting or scene document with enough identity to diagnose the drift
- **AND** it SHALL NOT treat a snapshot of that unexpected state as the canonical baseline

### Requirement: Default configuration baseline

The published E2E world SHALL use documented default settings. A test requiring a non-default setting SHALL apply and restore it through a shared fixture.

#### Scenario: Case requires a non-default setting

- **WHEN** an E2E case requires a setting other than the published world default
- **THEN** it SHALL apply that setting through a shared fixture and restore the prior value in cleanup

### Requirement: Stateful E2E case restoration

E2E cases SHALL restore mutated actors, chat, settings, scenes, tokens, and other shared resources before completion. For [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) and [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) documents, cleanup SHALL use documented update/delete APIs and limit deletions to case-owned identifiers or flags. A cleanup failure SHALL be surfaced rather than silently permitting the next case to inherit it.

#### Scenario: Case completes or its assertion fails

- **WHEN** a stateful E2E case finishes, whether normally or with a failed assertion
- **THEN** its owned changes SHALL be restored and verified before another case depends on the shared resources

#### Scenario: Previous run was interrupted

- **WHEN** pre-test setup finds leftover documents marked as belonging to the test suite
- **THEN** it SHALL remove only those identified leftovers and verify its declared preconditions
- **AND** unrelated documents SHALL remain untouched

#### Scenario: Unexplained baseline drift

- **WHEN** a declared fixture Actor or setting differs from its canonical baseline for an unknown reason
- **THEN** setup SHALL fail with a field-level diagnostic rather than silently resetting the value and continuing

### Requirement: Full-suite reproducibility

Stateful E2E cases SHALL pass in isolation and in the serial full suite. Focused repeats and order-varied execution SHALL reveal setup leaks without increasing retry counts or timeouts. A case that creates an [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)-linked [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) SHALL verify the prerequisite game action succeeded before asserting the Token exists; a case resolving a [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) SHALL wait for observable document/canvas readiness rather than a fixed delay.

#### Scenario: Skelettarius cast has a polluted or incorrect roll input

- **WHEN** the Skelettarius E2E case finds an unexpected negative caster modifier or failed spell result
- **THEN** it SHALL report the contributing roll inputs and stop before interpreting a missing summoned Token as the primary failure
- **AND** a clean baseline SHALL not exhibit the previously observed unexplained `-36` Wunden/Furcht modifier

#### Scenario: Pestgestank zone targets are resolved

- **WHEN** the case creates inside and outside [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) objects and a [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html)
- **THEN** it SHALL wait for the relevant observable readiness condition and select only the inside Token
- **AND** a mismatch SHALL report document IDs, canvas placeables, Region membership and containment results

#### Scenario: Suite order changes

- **WHEN** focused stateful cases are run alone, repeatedly or in a different order
- **THEN** their assertions and cleanup SHALL produce the same outcome without dependence on a prior test

### Requirement: Visible control reachability

Critical E2E assertions SHALL prove controls are visibly reachable through layout or scrolling before activation.

#### Scenario: Critical control is activated

- **WHEN** an E2E case activates a critical control
- **THEN** it SHALL establish that the control is visibly reachable through the current layout or scrolling

### Requirement: E2E test case determinism

E2E test cases SHALL use predicate-based waits (`expect(...).toBeVisible()`, `waitForFunction`, `waitForSelector`) for asynchronous UI state and SHALL NOT use fixed-duration `waitForTimeout` calls as substitutes for waiting on an observable condition.

#### Scenario: Predicate-based wait is used

- **WHEN** an E2E test case needs to wait for UI state (dialog visible, chat message present, effect applied)
- **THEN** the test SHALL wait on a predicate (`expect(...).toBeVisible()`, `waitForFunction`, `waitForSelector`) with a bounded timeout instead of a fixed `waitForTimeout`

#### Scenario: Fixed-duration wait is prohibited

- **WHEN** an E2E test case contains a `waitForTimeout` call
- **THEN** the call SHALL be removed and replaced with a predicate-based wait derived from the observable condition of the scenario

### Requirement: Restart-dialog isolation

E2E cases SHALL dismiss Foundry reload/restart confirmation dialogs they trigger (e.g., `reload-world-confirm`) before continuing with subsequent interactions, and SHALL restore any affected settings. A leftover reload dialog SHALL NOT intercept pointer events of later steps.

#### Scenario: Settings save triggers reload dialog

- **WHEN** an E2E case saves a setting that makes Foundry open a reload confirmation dialog
- **THEN** the case SHALL dismiss the dialog (e.g., click `No` / `data-action="no"` or the equivalent) before performing subsequent clicks or assertions
- **AND** the affected setting SHALL be restored in cleanup (e.g., `afterEach`)

#### Scenario: Reload dialog interception is prevented

- **WHEN** an E2E case continues after a settings save
- **THEN** no open reload dialog SHALL intercept pointer events of later steps

### Requirement: Login readiness waits

The E2E login fixture SHALL wait for world readiness through a predicate (`game.ready && game.messages`) and SHALL NOT rely on `waitForLoadState('networkidle')` as a readiness signal. When a page already has an active game session, the fixture SHALL fast-path directly to the readiness wait instead of re-navigating and re-joining.

#### Scenario: Fresh login waits on game readiness

- **WHEN** an E2E test logs into the world
- **THEN** the fixture SHALL wait until `game.ready` is true and the game data is available (e.g., `game.messages`) with a bounded timeout
- **AND** it SHALL not depend on `networkidle` (Foundry WebSockets keep the network active)

#### Scenario: Reused session fast-paths

- **WHEN** the page already shows the game UI for the configured world
- **THEN** the fixture SHALL skip navigation and login and SHALL only wait for world readiness

### Requirement: Required Pre-Effect E2E scenarios execute with deterministic prerequisites

The required tied supernatural casting and compatible profane skill/talent Pre-Effect E2E scenarios SHALL establish or assert their prerequisite [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), and configured pack data before exercising the UI. Missing prerequisites SHALL fail with a diagnostic instead of skipping the scenario. Test-created data SHALL be restored through the shared fixture contract even when an assertion fails. The scenarios SHALL retain their existing user-visible casting, dropdown, and persistence assertions.

#### Scenario: Tied automatic casting executes

- **WHEN** E2E-026 runs against the documented baseline world
- **THEN** it SHALL establish two equal-best supernatural skills for the caster and assert automatic selection without a skill prompt
- **AND** it SHALL not skip because the original Actor lacks such a tie

#### Scenario: Compatible profane talent persists

- **WHEN** E2E-027 configures a profane AvoidTest skill and compatible talent
- **THEN** it SHALL assert the source prerequisite, the compatible UI option, and persistence after save and reopen
- **AND** it SHALL fail clearly if any required option disappears rather than skip

#### Scenario: Cases are isolated

- **WHEN** E2E-026 and E2E-027 run alone, twice in succession, or in reverse order
- **THEN** they SHALL make the same behavioral assertions and restore test-owned Actor/Item state after every run

### Requirement: E2E startup restores declared baseline settings

The shared E2E login fixture SHALL restore each setting named in `E2E_BASELINE.mutableSettings` to its declared value after the configured baseline world is ready and before asserting the baseline. It SHALL then validate the restored settings with the normal baseline assertion.

#### Scenario: Interrupted non-default setting is recovered

- **WHEN** a previous E2E process leaves a declared baseline setting at a non-default value
- **THEN** the next shared-fixture login SHALL restore the declared default before the test begins

#### Scenario: Other baseline dependencies remain validated

- **WHEN** the configured E2E world lacks a required user, actor, ownership relation, or active scene
- **THEN** baseline validation SHALL still fail after setting recovery

## Data Model

N/A — E2E testing does not define persistent data.

## Cross-References

- [importer](../importer/spec.md) — XML import tested by e2e-016
- [combat](../combat/spec.md) — Combat dialogs tested by e2e-001 through e2e-012
- [actor-sheets](../actor-sheets/spec.md) — Actor sheets tested by e2e-007, e2e-013
