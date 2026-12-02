# Pre-Effect Showcase compositor

Creates a 1280 × 720, 30 fps VP8 WebM from local video clips and a JSON storyboard. It uses the installed Playwright Chromium and browser `canvas.captureStream()` / `MediaRecorder`; it downloads no assets and does not need FFmpeg. The final file gets an EBML duration entry so players can display its runtime and seek accurately. Output length must be 35–120 seconds.

## Run

Put `storyboard.json` beside the source clips. Each `start` and `end` is a time in seconds within that clip; the selected portion is placed in the final video in storyboard order. The renderer checks Playwright's browser cache and common Chrome / Edge install paths; when using a different local Chromium installation, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path.

```powershell
node utils/pre-effect-showcase/render.mjs .\path\to\storyboard.json .\path\to\showcase.webm
```

The output argument is optional; by default the WebM is saved beside the storyboard with the same base name. Run from the repository root. Playwright and a compatible local Chromium installation must already be present.

## Storyboard

```json
{
    "transitionSeconds": 0.35,
    "segments": [
        {
            "clip": "recordings/forest.webm",
            "start": 1.2,
            "end": 8.5,
            "text": "Der Wald schweigt",
            "subtitle": "Ein Pre-Effect verändert den Zauber"
        },
        {
            "clip": "recordings/caster.webm",
            "start": 3,
            "end": 11,
            "text": "Die Vorbereitung beginnt"
        },
        {
            "clip": "recordings/result.webm",
            "start": 0,
            "end": 8
        },
        {
            "clip": "recordings/closeup.webm",
            "start": 2,
            "end": 10,
            "text": "Bereit für den Zauber"
        },
        {
            "clip": "recordings/scene.webm",
            "start": 4,
            "end": 12,
            "text": "Pre-Effects in Ilaris"
        }
    ]
}
```

The sample timing above is illustrative; replace every clip path with a real recording and choose available in/out points. The sum of selected durations, minus `transitionSeconds` for each join, must be 35–120 seconds. Set `transitionSeconds` to `0` to cut directly. Crossfades can be up to 2 seconds. Text is optional and appears in a dark translucent lower title card; use `subtitle` for a smaller second line. Clips must be WebM or MP4, and all paths must stay inside the storyboard folder. The renderer checks file paths, timing, duration and clip in-points before rendering, then checks the selected out-points against each clip's actual duration in Chromium.

The render runs in real time, so a 40-second video takes about 40 seconds. The script saves the completed WebM to the requested output path. A segment can set `"position": "top"` to move its title card above the controls; the default is `"bottom"`.
