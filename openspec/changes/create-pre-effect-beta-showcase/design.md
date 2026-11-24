## Context

The video is a short feature overview for the beta. The separate illustrated tutorial change supplies detailed instructions. The existing Playwright setup supports browser recording, but its normal test configuration is not a finished video-production workflow.

## Goals / Non-Goals

**Goals:** Real gameplay footage, brief German captions, a lightly cinematic presentation, accurate beta messaging, and reproducible capture and editing.

**Non-Goals:** A full tutorial, product UI changes, production-grade animation, automatic public distribution, or a requirement for speech or music.

## Decisions

1. Target approximately 35–45 seconds, adjusting for readability. Suggested sequence: opening title; targeted cast and actor effect; zone or Ignisphaero sphere with its real result; a short authoring view; beta title and limitation notice. Choose the scene setup against the actual current implementation, not staged or invented results.
2. Record discrete, repeatable clips at a consistent viewport in an isolated Foundry world using Playwright where practical. Finalize the browser context so the recording is written. Do not modify the user's current test world. Make example names and rolls readable, and avoid private information.
3. Edit clips into a single video with brief overlays, deliberate pauses, modest pans or crops, and restrained cuts. If shown, explosion range and outcomes must correspond to actual behavior. Avoid text that suggests all spells or rules are automated. Include a visible beta notice and point to the guide in accompanying handoff text.
4. Check available tooling before choosing output encoding. Playwright can produce WebM; deliver a widely playable final format supported by the available toolchain and document any conversion and asset locations. Retain the capture script, storyboard, overlay timings, and editable sources where practical. No unsupported promise of audio or a specific encoder.
5. Review the final rendered file for playback, legibility at normal viewing size, factual accuracy, and timing; verify each scene in a real Foundry runtime. Use only assets and optional audio that can be shared with the video, with attribution where required.

## API Surface

Capture should operate the normal UI. If setup needs document APIs, verify [Actor](https://foundryvtt.com/api/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/classes/foundry.documents.Item.html), and [MeasuredTemplate](https://foundryvtt.com/api/classes/foundry.documents.MeasuredTemplate.html) in the current v14 documentation and prefer existing system fixtures and documented `foundry.utils.*` helpers. No new Hooks are expected. [Playwright video recording](https://playwright.dev/docs/videos) requires closing the context to finalize video.

## Testing Strategy

Test the capture path in an isolated world and inspect the finished export from start to finish. Compare the footage and captions with current implemented behavior and beta documentation. Existing E2E tests are regression evidence and must not be weakened for filming. No unit or compendium changes are anticipated.

## Risks / Trade-offs

- Cinematic pacing can obscure the actual UI: keep overlays brief and visible long enough to read.
- Captures can age as the beta evolves: record version and reproduction instructions and recheck shortly before release.
- Video files can be large and encoders unavailable: inspect tooling and choose a practical, documented delivery location and format rather than assume a codec.
- Resetting an isolated scene is preferable to changing a shared world; the capture must not interfere with manual tests.
