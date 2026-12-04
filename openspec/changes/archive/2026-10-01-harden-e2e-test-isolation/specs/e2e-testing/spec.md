## MODIFIED Requirements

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
