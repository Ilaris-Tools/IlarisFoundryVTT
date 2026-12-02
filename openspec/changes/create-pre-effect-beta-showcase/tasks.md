## 1. Storyboard and preparation

- [x] 1.1 Confirm current beta capabilities and limitations, choose concrete working spell and zone examples, and draft the approximately 35–45 second storyboard with German overlays and scene timings.
- [x] 1.2 Inspect available recording and editing tools, select an achievable playable format and delivery location, and document optional asset licensing and attribution.
- [x] 1.3 Check Foundry v14 API documentation and the community wiki for relevant document APIs and helpers if scene setup needs them; reuse existing isolated-world fixtures.

## 2. Capture

- [x] 2.1 Prepare a reproducible isolated Foundry world and capture actual targeted-cast, resulting actor-effect, zone or Ignisphaero outcome, and authoring scenes without altering the user's test world.
- [x] 2.2 Record consistent, readable clips with Playwright or an equivalent available tool and preserve the capture steps and source clips where practical.

## 3. Edit and deliver

- [x] 3.1 Edit the clips with concise German text, restrained transitions and framing; identify the beta and its manual limitations without overstating automation.
- [x] 3.2 Export a playable local video and document scene sources, overlay timings, reproduction steps, encoding and a link to the beta guide; do not publish automatically.

## 4. Validation

- [x] 4.1 Verify each depicted result in the running isolated world against current beta behavior and documentation.
- [ ] 4.2 Watch the complete exported video at normal viewing size and check playback, pacing, text legibility, factual accuracy and optional asset permissions.
- [x] 4.3 Run relevant existing E2E coverage if capture automation changes it; preserve test assertions and diagnose failures rather than weaken tests. Existing tests were unchanged; both dedicated capture cases passed.

## 5. Revised showcase world and storyboard

- [x] 5.1 Audit current Tlalucs Odem Pestgestank and Pandämonium data and behavior; update the storyboard with accurate German captions, actual manual boundaries and readable timing. Treat the original draft as historical, not proof of the new scenes.
- [ ] 5.2 Prepare or obtain a coherent scene background and two distinct character portraits/token images, recording provenance and intended usage rights; build a reproducible isolated showcase world without changing the user's worlds.
- [x] 5.3 Verify Foundry v14 Scene, Actor, TokenDocument and RegionDocument APIs and the community wiki for scene setup, and reuse existing world and capture helpers. Foundry v14 stores backgrounds on Scene Levels.

## 6. Revised capture and edit

- [x] 6.1 Capture actor one placing and rotating Tlalucs' cone toward actor two, then casting, showing the Zähigkeit-16 prompt and a reproducible failed check through the real UI.
- [x] 6.2 Show actor two's actual Effects tab with the resulting -4 modifier and duration; verify the damage, failed check and effect against current behavior.
- [x] 6.3 Capture placement and visible repositioning of Pandämonium, verify the zone's new position persists, and capture an actual token movement with the corresponding GE prompt/result and a clear indication that movement and remaining consequences are manual.
- [x] 6.4 Edit the footage as one coherent encounter with short German text, beta identification and manual limitations; reuse the existing compositor as useful, extending its permitted duration if required.
- [x] 6.5 Export the revised video locally and document scene setup, image provenance, clips, timings, reproduction steps and beta-guide link; do not publish.

## 7. Revised verification

- [ ] 7.1 Run isolated Foundry verification for both complete player paths, including region placement, token movement, prompts, failed Tlalucs resistance, target effect, exact cleanup and relevant diagnostics. Preserve existing tests and assertions.
- [ ] 7.2 Play and visually review the complete final export at normal viewing size for continuity, pacing, readable text, accurate effects and absence of private data; review asset rights for the intended audience.
- [ ] 7.3 Run applicable checks for any modified capture or editing tools and record fresh evidence, distinguishing it from the original draft.
- [x] 7.4 Resolve or clearly explain the misleading square appearance of Pandämonium's two-step circular Region on the showcase's square grid before treating the video as final; preserve truthful footage of actual Foundry behavior. The revised edit shows the outline and cell coverage together while moving the Zone.
