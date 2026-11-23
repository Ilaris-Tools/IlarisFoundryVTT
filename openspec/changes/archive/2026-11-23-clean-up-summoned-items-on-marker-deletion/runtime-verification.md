# Runtime verification: summoned Item marker deletion

**Scope:** Runtime-relevant Actor sheet action and linked Item lifecycle.

**Environment:** Isolated copy of the published `ilaris-e2e-world-v14363-r1` baseline, Foundry v14, port 30150. The user's existing world is not used. Code-only changes are loaded by the lifecycle `Restart`; no compendium sources changed.

**UI contract:** The existing effect-tab rows and trash control remain in place. An authorized GM or owner deletes exactly one summon marker and its associated Item. An invalid, vetoed or unauthorized operation retains the marker where applicable and presents a readable German notification. No theme-sensitive styling was changed.

| Case                                        | Evidence                                                                                                                                                                                    | Status                        |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| GM and player delete one of several summons | `manual-marker-cleanup.spec.ts` uses the visible effect-tab control, checks the matching Item and marker, another summon and unrelated Item.                                                | Pass                          |
| Item already removed or provenance differs  | The same browser cases remove an already-orphaned marker and check that a mismatch preserves both documents and reports an error.                                                           | Pass                          |
| Unlinked Token and simultaneous clients     | `synthetic-marker-concurrency.spec.ts` drives the actual Token sheet and overlapping GM/player actions with a deterministic fixture barrier; checks the unaffected summon and base Actor.   | Pass after final cleanup code |
| Existing ending paths                       | E2E-034 covers expiry in both stacking modes, Wurfstern charge consumption, normal weapon summoning and shared main-hand selection.                                                         | Pass                          |
| Veto, retry, permissions and failure        | Focused actor sheet and lifecycle unit tests cover denied/vetoed operations, retries, invalid provenance and concurrent dispatch; all existing concentration and armed-combat tests remain. | Unit-tested                   |

Test-owned Actors, Tokens, effects, Items, chat messages and settings are restored via the fixtures. Screenshots are stored under `.tmp/e2e-261120-review-apply/results-034-final`; the effect-tab screenshot was inspected. All ten E2E-034 cases passed against the final version, including concurrent unlinked-Token actions. Module-driven deletion outside the system effect-tab action remains outside this change.
