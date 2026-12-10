# Runtime verification for recover-ranged-defense-without-dodge-rating

- **Scope** Runtime-relevant
- **World** `ilaris-e2e-world-v14363-r1` on port 30154 in the isolated Foundry v14 copy
- **Status** Passed

## UI acceptance

Shared chat defense prompt and dodge roll dialog. When needed, place the unmodified PW input before the standard roll and modifier controls. Keep the existing decline action reachable after cancellation.

## Cases

| Coverage                                                                 | Expected result                                                                                                                     | Status |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Ignifaxius against a player-owned creature without Akrobatik or Athletik | Cancel and close each restore both defense actions. Entering PW 99 produces one successful roll and the spell is visibly deflected. | Pass   |
| Ordinary ranged attack against the GM's creature without a dodge rating  | Cancel, close, reopen and submit show the same manual PW flow and one successful roll.                                              | Pass   |
| Existing ranged defense flow                                             | Prepared Akrobatik still answers Ignifaxius. Declining defense still applies the existing eligible effects.                         | Pass   |

World settings and fixture documents are scoped to the isolated world. The tests restore their baseline through the shared fixtures and their own teardown.

E2E-042 used `e2e-gm` and `e2e-player` and a temporary linked creature cloned from the published baseline NPC. The runner removed exactly its Token and Actor and restored the dodge setting. The `manual-dodge.png` screenshots in `.tmp/pre-effect-follow-ups-combat-final/` show the base PW field before the standard dice and modifier controls. The focused unit cases verify prepared attribute and talent values, zero, invalid input and prompt recovery. The existing armed-defense tests verify one-time resolution.
