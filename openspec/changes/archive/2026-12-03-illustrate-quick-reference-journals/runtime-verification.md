# Runtime verification

## UI acceptance

The three Pre-Effect lookup pages retain their headings and existing content. Each image appears beside the relevant explanation and has a visible caption. The four exercise pages keep their existing order and content.

## Evidence

- The overview uses the verified `damage-authoring.spec.ts` capture of the damage fields.
- The resistance page uses captures from `resistance-authoring.spec.ts` for editor and chat.
- The creature page uses `herbeirufung-feuer-picker.png` from the passed isolated `e2e-035-creature-summoning.spec.ts` case. It shows the creature type, the selected Feuerdschinn and the permissions hint.
- `PackAndRestart` built the journal in the isolated system copy on port 30152. The browser test passed and verified all seven pages and 26 loaded local images with alt text.
- The creature picker page was visually inspected in `journal-creature-picker.png`. The image and caption fit the journal content column. The full-dialog screenshot scales down in the default window, so the adjacent text supplies the exact menu and field names.
