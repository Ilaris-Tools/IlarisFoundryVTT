# Runtime Verification: fix-llm-spell-proposal-contract

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `8ac8cc19`

## Applicability and traceability

The LLM prompt contract and spell editor placement affect generated proposals and GM authoring.

| Case  | Requirement / task                   | Player-visible behavior                                                                 |
| ----- | ------------------------------------ | --------------------------------------------------------------------------------------- |
| RV-01 | Whole-spell generator placement, 3.1 | The GM sees Generieren before Automation; a player does not.                            |
| RV-02 | Proposal validation, 3.1             | A valid proposal can be selectively accepted; an invalid one leaves the Item unchanged. |

## Preconditions and baseline

Use the published E2E world and the test's temporary spell copy. A temporary local wrapper preserved and restored the identified pre-existing world changes; its backup remains in `.tmp/test-world-extra-items-backup.json`. Restarted Foundry after code/template changes and checked `Status`. Consulted Foundry v14 Item and ItemSheetV2 plus foundryvtt.wiki helper guidance.

## UI acceptance contract

The GM generator action follows standard spell configuration and precedes the Automation section on the Pre-Effects tab. Preview and selective acceptance retain their order. The player sees no generator action. Check the existing dark theme for clipping.

## Cases and evidence

- **RV-01 — pass:** E2E-059 opens the real GM and player sheets, asserts the button's DOM position and player non-access, and captures `evidence/llm-generator-placement.png`. `page.evaluate` only supplies the isolated endpoint fixture and inspects Item state.
- **RV-02 — pass:** E2E-059 receives a controlled proposal, accepts one field, closes a second proposal, and rejects an invalid one without changing the Item. Evidence: `e2e/cases/e2e-059-llm-pre-effect-review/e2e-059-llm-pre-effect-review.spec.ts` and `evidence/llm-review.png`. Unit tests feed no-resistance and resistance examples to the actual validator and assert the Ignifaxius context.

## Teardown and final assessment

The test closes both clients, removes its temporary Item and restores GM/player LLM settings. The world-preserving wrapper restores the identified pre-existing actor, Item, effect and setting changes. The relevant E2E case, complete Jest suite and lint passed. No unexpected browser diagnostic was reported by the case. The external model is represented by a deterministic local response, so provider quality remains outside this test.
