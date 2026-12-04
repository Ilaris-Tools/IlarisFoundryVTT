# Runtime Verification: support-creature-resistance-fallback

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `8ac8cc19`

## Applicability and traceability

Creatures lacking a configured skill need a visible, authorized resistance decision.

| Case  | Requirement / task | Player-visible behavior                                                                      |
| ----- | ------------------ | -------------------------------------------------------------------------------------------- |
| RV-01 | Exact skill, 3.1   | A creature with the skill opens the ordinary resistance roll.                                |
| RV-02 | Missing skill, 3.1 | The GM sees the creature, skill, source and success/failure choices without a fabricated PW. |
| RV-03 | Outcome, 3.1       | Both manual decisions apply their configured outcome.                                        |

## Preconditions and baseline

Use the published Testlauf-Npc creature and a temporary spell. No documented equivalent skill mapping exists. The wrapper saves the test world's pre-existing changes and restores exact original IDs/data after the case. Foundry was restarted and checked with `Status`. Consulted Foundry v14 Actor, DialogV2 and foundryvtt.wiki helper guidance.

## UI acceptance contract

The existing chat prompt opens the ordinary roll dialog for an exact skill. For missing data it opens a GM modal with clear success and failure actions and no numerical PW. The existing dark-theme dialog must keep text/actions readable without clipping.

## Cases and evidence

- **RV-01 — pass where fixture permits:** E2E-060 detects whether the published creature owns a valid exact skill and, if so, opens its normal roll dialog. The current fixture lacks a suitable exact skill, so the exact path is covered by the unit suite rather than this runtime run.
- **RV-02 — pass:** E2E-060 clicks the rendered resistance chat button and checks the GM dialog's creature, skill, source and no-PW text. Screenshots: `evidence/manual-resistance-success.png` and `evidence/manual-resistance-failure.png`.
- **RV-03 — pass:** The test presses both visible decision buttons in separate prompts and confirms distinct configured Active Effect values and outcome flags. Evidence: `e2e/cases/e2e-060-creature-resistance-fallback/e2e-060-creature-resistance-fallback.spec.ts`. `page.evaluate` is limited to fixture setup and state corroboration.

## Teardown and final assessment

The test removes its temporary spell, chat messages and result effects by ID and checks the published baseline. The wrapper restored the user's original world documents and health; a read-only drift inspection confirmed the same pre-existing IDs and values. The focused E2E case, complete Jest suite and lint passed. Only an accepted existing weapon-property warning appeared; the diagnostic classifier reported no unexpected warning or error. Exact creature skill UI remains unverified in the current fixture.
