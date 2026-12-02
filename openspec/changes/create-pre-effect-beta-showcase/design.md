## Context

The first 41-second draft established the recording and editing path but used a generic test scene and unrelated exercises. The requested revision is a single visual story with two identifiable characters, a deliberately designed world, Tlalucs Odem Pestgestank and Pandämonium. The separate illustrated tutorial provides detailed instructions. Existing capture tooling and the draft remain useful starting points; neither proves the new sequence.

## Goals / Non-Goals

**Goals:** Real gameplay footage, brief German captions, a lightly cinematic presentation, accurate beta messaging, and reproducible capture and editing.

**Non-Goals:** A full tutorial, product UI changes, production-grade animation, automatic public distribution, or a requirement for speech or music.

## Decisions

1. Build a visually coherent isolated showcase world: an atmospheric, readable scene background, appropriate grid, two recognisable character portraits and matching tokens with good contrast. Verify permissions and attribution for any assets and document their origin; generated assets are acceptable. Never overwrite the user's world. Keep scene, token and document setup reproducible through documented Foundry APIs.
2. The opening gameplay sequence follows actor one casting **Tlalucs Odem Pestgestank**: show the cone placement and rotation toward actor two, the actual cast and chat resistance request, then the target's failed **Zähigkeit** check. Show the resulting -4 all-roll modifier and duration on actor two in the Effects tab. Make the failure reproducible for recording without misrepresenting a test roll as a normal random outcome.
3. Continue in the same scene with **Pandämonium**: place its zone, visibly move the already placed zone, then move a token in relation to it and show the actual movement-related GE check/prompt. Verify the repositioned zone's persisted geometry, and distinguish manually moving a zone from manually moving a token and the system's automatic prompts. Any remaining non-automated consequences are explained briefly. Verify the applicable trigger and do not depict a failed result or extra automation that did not occur.
4. Use short German captions, a coherent opening and a beta/manual-limits ending; edit as one encounter with clear visual continuity. Allow a longer runtime than the former 35–45 second goal if needed to make placement, checks and the Effects tab comprehensible. An editor glimpse is optional, not a substitute for gameplay.
5. Record repeatable clips at a consistent viewport in the isolated showcase world using Playwright where practical, with actual UI actions and result assertions. Finalize the browser context so video is written. Keep the existing user's world and previous draft intact; avoid private data.
6. Reuse the existing browser-based WebM compositor where practical; update its fixed 35–45 second validation if the storyboard needs more time. Deliver a playable local video with the world setup, scripts, storyboard, source clips and asset provenance. No music, voiceover or publication is required.
7. Review the complete export at normal viewing size for pacing, legibility and factual accuracy, verify every depicted result in Foundry, and document source-asset rights before any eventual public release.

## API Surface

Capture should operate the normal UI. If setup needs document APIs, verify [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), and [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html) in the v14 documentation and prefer existing fixtures and [foundry.utils helpers](https://foundryvtt.com/api/v14/modules/foundry.utils.html). No new Hooks are expected. [Playwright video recording](https://playwright.dev/docs/videos) requires closing the context to finalize video.

## Testing Strategy

Test the capture path in an isolated world and inspect the finished export from start to finish. Compare the footage and captions with current implemented behavior and beta documentation. Existing E2E tests are regression evidence and must not be weakened for filming. No unit or compendium changes are anticipated.

## Risks / Trade-offs

- Cinematic pacing can obscure the actual UI: keep overlays brief and visible long enough to read.
- Captures can age as the beta evolves: record version and reproduction instructions and recheck shortly before release.
- Video files can be large and encoders unavailable: inspect tooling and choose a practical, documented delivery location and format rather than assume a codec.
- Resetting an isolated scene is preferable to changing a shared world; the capture must not interfere with manual tests.
