# Showcase runtime verification

## Archive handoff: accepted with outstanding checks

On 2026-12-18, the user accepted closing and archiving this change with the remaining tasks outstanding. This acceptance does not assert that a fresh-world rerun, a complete normal-speed visual review, or a public-use rights review took place. The video remains local and public-use rights still need verification before publication.

The release guidance names the existing [Screencasts playlist](https://www.youtube.com/playlist?list=PLgv_FQFVPJ-6vOKI3jrfy9d2xfqzQSE-X) as the optional showcase destination. The current revised cut remains a local draft: complete normal-size playback and creative review, clean-world verification, and documented public-use rights for the visible background and character assets are still open (see tasks 5.2, 7.1, and 7.2). Do not add a public showcase link or publish the video until those checks are recorded as accepted. The beta guide and community announcement can ship without it.

## Revised story (in progress)

- The original draft evidence below predates the revised story and does not validate it.
- A separate `ilaris-showcase-story` world and system copy were prepared on port 30152. The generated temple background and two character images are retained under `showcase/pre-effect-beta-story/assets/`; Foundry v14 stores the background on the scene's default Level. The user's worlds were not changed.
- The actual Tlalucs Odem Pestgestank source was used. An isolated recording test passed with the rotated cone, the chat prompt, a real failed Zähigkeit check (13 against 16, no test modifier), and the target's -4 effect. Actor attributes, skill, health and temporary effects were restored after the run. The world damage-type registry was reset to current defaults because its copied baseline omitted the default `TRUE_DAMAGE` type.
- The actual Pandämonium source was used. An isolated recording test passed with placement, visible region drag, geometry moving from x=650 to x=750 and persisting after reload, visible token movement, and the GE resistance request. The test restored its setting, token and test-owned region.
- The two recordings use deterministic rolls for reproducibility; they do not claim random outcomes. The Pandämonium clip does not resolve the GE check.
- The 67.3-second local cut uses a fresh Pandämonium recording with the `show-circle-zone-outline` change. Visual checks at 45, 51.8, 54.3, 60 and 65 seconds show placement, the Zone moving with its circular outline and cell coverage, the actual GE prompt and the closing caption. The intermediate browser reload is cut from the video. A clean-world rerun of the setup and creative review remain pending.
- Automated browser playback reached the end of the new export without a media error at 3× speed.

## Original draft (historical)

- Environment: separate Ilaris 14.1.0 system copy and isolated Foundry VTT 14.363 E2E world, port 30151. The user's world was not used.
- **Pass:** `e2e-showcase-cast/showcase-cast.spec.ts` creates two temporary actors, configures a +2 MU exercise through the real editor, selects the other actor in the real spell dialog, casts and verifies the resulting Actor effect and visible row. The success roll is made deterministic for filming. Source: `showcase/pre-effect-beta/sources/target-and-editor.webm`.
- **Pass:** `e2e-showcase-zone/showcase-zone.spec.ts` creates a configured example zone, places it and casts through the UI, then verifies the actual resistance prompt. It does not roll the resistance check or claim a further result. The isolated world's pause state and test-owned documents are restored. Source: `showcase/pre-effect-beta/sources/zone.webm`.
- **Pass:** Renderer created a 41-second 1280×720 VP8 WebM from the two recordings. Local Chromium played the result continuously to the end and could seek with a finite 41-second duration. Eight timeline frames across all seven scenes were inspected for visible text, corresponding UI and absence of the pause overlay.
- **Review still recommended:** The entire export was played programmatically and representative frames were visually inspected; a continuous human visual review of the pacing and presentation remains open. The user requested an initial attempt and can assess the draft before publication.
- No third-party audio was added. The recordings use Foundry, Ilaris and isolated-world visual assets; their redistribution rights have not been independently verified for public publication.
- No existing E2E tests were changed for recording. Both new capture cases passed; the zone test was additionally rerun with a normal UI click instead of a forced click. `npm run lint` passed, and 109 unit suites / 1,506 tests passed with E2E and the isolated `.tmp` copy excluded from Jest discovery.
