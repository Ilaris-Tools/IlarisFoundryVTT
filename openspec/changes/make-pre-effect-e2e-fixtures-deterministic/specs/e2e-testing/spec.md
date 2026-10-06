## ADDED Requirements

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
