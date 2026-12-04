# Ballistic zone defense before effects

## Reproduction and implementation evidence

Before the fix, both new dialog regression cases called the Pre-Effect processor with both geometric occupants immediately after casting. Neither the instant cone nor the persistent creation trigger offered defense first. The fixture used a caster, two unlinked tokens of the same world Actor in the Region, and one token outside, with an empty manual target selection.

After the fix the same tests obtain two independent ranged defenses. A successful defense produces zero effect calls. Two concurrent copies of the other token's declined outcome produce exactly one KK 16 application for that token. The persistent case additionally checks the originating Region ID. The existing ordinary ballistic spell, aimed hit zone and zone lifecycle tests remain in place.

The compendium source and the existing `aeolitus-zone-spell` requirement describe continuing wind for Langer Atem, including entry and forward round starts. They describe no additional ballistic attack for these later events. Only creation now defers the occupant effects until defense. Compendium data did not change.

The implementation uses the existing helpers for geometric containment, owner-routed ranged prompts, and one-time ballistic outcomes. The active GM derives a player's persistent attack from the authorized cast message. See the v14 [Region](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), and the [community helper index](https://foundryvtt.wiki/en/development/api/helpers).

## Isolated runtime cases

| Case                 | Status | Player path and assertions                                                                                                                                                                                                                         |
| -------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aeolitus Basis       | pass   | The GM places the cone and casts with no selected targets. The defender sees a defense and zero KK prompts per geometric target. Successful Akrobatik, failed Akrobatik and declining defense yield zero, one and one KK 16 prompts, respectively. |
| Aeolitus Langer Atem | pass   | Repeat the same three outcomes with the persistent form selected. Region membership and the original cone stay attached to that cast.                                                                                                              |

Both cases are in E2E-042. They use HatAlles, three temporary unlinked tokens of the player-owned Testlauf-Held and a temporary owned copy of the compendium Aeolitus. The initiating client uses the sheet, form selector, map preview, placement click and cast control. The defender uses the real chat buttons and Acrobatics roll dialog. Browser evaluation prepares the fixtures, inspects geometric membership and restores state. E2E-038 retains the existing player countercheck, condition, Sturm and persistent zone coverage. Expected screenshots are `test-results/e2e-042-aeolitus-basis.png` and `test-results/e2e-042-aeolitus-langer-atem.png`.

Both E2E-042 cases passed on 2026-11-19 in the isolated published baseline on port 30001. The first attempts exposed test setup errors: the player was logged in after the baseline had been modified, and the caster had no energy. The fixture now logs in both clients before changes and supplies temporary energy, restoring the captured Actor afterward. The tests assert unexpected console diagnostics and clean up the cast's draft/final Region, temporary targets and spell, caster and settings, and player client. Both screenshots were captured and the Basis screenshot was visually inspected; subsequent Playwright runs cleared the temporary files. No source-pack rebuild was needed.
