## Context

E2E-026 skips its tied supernatural skill scenario when the caster has no suitable tie. E2E-027 skips profane skill or talent persistence when its dropdown has no matching entries. These are required behaviors in the Pre-Effect E2E spec, so a green run can omit coverage. The tests already use a dedicated Foundry world, `HatAlles`, imported Items, and shared baseline/fixture utilities.

## Goals / Non-Goals

**Goals:** Ensure required scenarios execute or fail clearly on missing prerequisites, preserve their assertions, and leave the world state repeatable.

**Non-Goals:** Change spell behavior, relax expected results, broaden all E2E fixtures, or make pack data edits merely to satisfy tests.

## Decisions

1. For the tied-skill case, use a snapshot of the test Actor and establish a deterministic equal-best supernatural skill pair through ordinary Actor/Item document APIs when the baseline does not guarantee one. Restore it afterward. The test must still assert that automatic casting resolves without prompting for a skill.
2. For profane skill/talent selection, require the configured pack data and select a stable compatible pair from that known data. If the baseline lacks it, either create narrowly scoped test-owned documents or fail the setup with a precise diagnostic; never skip the behavioral assertion. Prefer existing shared baseline fixtures over a new test-local ad hoc data path.
3. Restore Actor/Item mutations and open UI state in `finally` or shared teardown. A test should pass when run alone, repeated, or after the other case. Do not increase timeouts or insert fixed waits to mask readiness failures.

## API Surface

- Foundry Documents used by fixture setup: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), including documented updates and embedded Item management. Verify exact v14 methods before applying.
- Hook events: none are introduced or changed. Tests exercise existing cast/resistance flows.
- Possible helper: [`foundry.utils.deepClone`](https://foundryvtt.com/api/v14/functions/foundry.utils.deepClone.html) for saving fixture state. Prefer existing `e2e/shared/` snapshot and restoration helpers. The [community wiki API guide](https://foundryvtt.wiki/en/development/api) was checked for utility patterns; official v14 documentation governs API signatures.

## Testing Strategy

- E2E-026: keep its automatic tied-skill casting assertion and make the tie setup deterministic. Run alone twice and after E2E-027.
- E2E-027: keep the compatible profane option, selection, persistence after save/reopen, and negative supernatural-option assertions. Run alone twice and before E2E-026.
- Assert fixture preconditions with meaningful failures, inspect restored Actor/Item state, and run the broader Pre-Effect E2E slice for regression. No production unit test is required unless reusable pure fixture selection logic is extracted; if it is, test its observable contract.

## Risks / Trade-offs

- [World baseline data differs] → State exact required packs and Actor data in `e2e/README.md`; fail setup diagnostically or create temporary test-owned data.
- [Fixture changes leak across cases] → Snapshot and restore through shared helpers, including failure paths; verify repeat and reversed order.
- [Setup masks a broken dropdown] → Assert the expected source data separately, then assert the UI offers the matching skill/talent; never create options by manipulating the DOM.

## Migration Plan

No runtime migration. Revert test/fixture and README edits together if needed. Do not change compendium `_source/` data for this proposal.

## UI Ordering

The test selects a stable compatible pair from source data and checks the resulting UI; no production UI ordering change is specified.

## Open Questions

None blocking. During apply, choose the smallest shared fixture setup supported by the actual E2E baseline and document its source.
