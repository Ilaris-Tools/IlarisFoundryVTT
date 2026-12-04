# Tutorial screenshot annotations

This utility adds numbered boxes and optional arrows to **existing, real** Foundry screenshots. It never edits the raw input. Each callout has a required explanation for the surrounding tutorial; use `--describe` to retrieve those explanations. Paths in the JSON manifest are relative to the repository root, independent of the manifest's location.

1. Capture a clean PNG/JPEG from the isolated Foundry world. Keep the original under a `raw/` folder, free of private data, and record the Foundry/system versions and reproduction steps alongside the tutorial.
2. Copy `manifest.example.json` to a project-owned manifest. For each actual screenshot set separate `input` and `output` paths and one `callouts` entry per explanation. Output is PNG. Number callouts consecutively and use the same numbers in the prose and alt text.
3. Coordinates use original image pixels, with `(0, 0)` at the upper left. `box` outlines the target; `badge` is the center of the numbered circle; optional `arrow` is the arrow tip. Place badges and arrow lines outside important labels and controls. Boxes have red and white strokes for contrast on light and dark UI; numbers provide a non-color cue.
4. Run from the repository root:

    ```sh
    node utils/tutorial-annotations/render.mjs path/to/manifest.json --check
    node utils/tutorial-annotations/render.mjs path/to/manifest.json
    node utils/tutorial-annotations/render.mjs path/to/manifest.json --describe
    ```

    The renderer uses the project's Playwright dependency and the system Edge browser on Windows or Chrome elsewhere. Set `PLAYWRIGHT_CHROMIUM_CHANNEL` for a different installed Chromium channel. `--check` validates structure and verifies that inputs exist, without creating images. Browser rendering additionally validates positions against each image's dimensions.

5. Inspect each generated screenshot at the actual documentation display size. Check that no badge, box, or arrow hides relevant text, all referenced numbers match the prose, the crop includes the real controls, and the alt text conveys their meaning. Revise the manifest and rerun as needed.

Never substitute a mockup or synthetic image for a user-facing Foundry capture. Preserve the manifest and raw screenshots so another contributor can reproduce the annotations after UI changes.
