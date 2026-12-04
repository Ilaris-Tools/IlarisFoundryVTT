# Runtime verification

- Environment: Foundry VTT 14.363, Ilaris 14.1.0, isolated E2E world on port 30151. User worlds were not used for the exercises.
- Compendiums: `PackAndRestart` ran `npm run pack-all` in the isolated system copy and restarted that world before checking the bundled journal.
- Immediate damage: `damage-authoring.spec.ts` passed, including saving and reopening the configured effect, casting it, and observing the damage message. The screenshots are from that run.
- Resistance: `resistance-authoring.spec.ts` passed, including the saved KO check, both marker configurations, and real success and failure outcomes. The chat screenshots are from the final successful run.
- Self-cast modifier: `tutorial-actor-buff.spec.ts` passed. A base duration of three produces four remaining initiative phases for this self-cast, as required by the existing self-cast duration rule. A real MU roll displayed the named +2 modifier and recorded the source in chat.
- Journal: `quick-reference.spec.ts` opened the packed in-game journal and verified its visible content and tutorial link. The published URL needs a documentation deployment before the newly added page becomes available online.
- Existing E2E-027 editor regression coverage: all 15 cases passed.
- The original screenshots and reproducible annotation manifest are under `docs/assets/pre-effect-tutorials/`; `utils/tutorial-annotations/README.md` documents regeneration.
- Unit tests: 109 suites and 1,506 tests passed with E2E and the isolated `.tmp` system copy excluded from Jest discovery. `npm run lint` passed. Local documentation links and screenshot manifest were checked.

## Additional Zone walkthrough

- `zone-authoring.spec.ts` passed on the isolated v14 E2E baseline at port 30152. It imported an editable Pandämonium copy, checked the visible shape, placement, triggers and GE 16, verified that a changed radius survived reopening, and deleted its copy.
- The scene result comes from the verified Pandämonium capture in the separate showcase world. It shows the two-step outline, native grid coverage and the GE prompt from a real cast and subsequent Token movement. The moved Region persisted after reload. The E2E-041 regression separately verified the failed movement marker and that no automatic Token repositioning occurs.
- Five screenshots were annotated and visually checked. The German walkthrough explains the existing editor hint about stopping movement, which overstates the implemented behavior. The journal and game mechanics were outside this extension.
- Local image links, screenshot manifest and strict OpenSpec validation passed.

## In-game tutorial delivery

- Built the isolated system copy with `PackAndRestart` on port 30152. The updated packed `Übersicht: Zauber, Liturgien & Pre-Effects` JournalEntry preserves the original document ID and reference pages. No world journal was imported or edited.
- `quick-reference.spec.ts` passed. It opened the bundled journal through the compendium and opened the four exercises from the table of contents, verifying all 22 rendered local images and their alt text. It also reopened both original reference pages. The saved `journal-zone-tutorial.png` was visually checked for legibility and clipping.
- Reviewed all 22 tutorial screenshots including 16 annotated images. Moved label 5 in the Pandämonium result from the measurement text to the circle edge over the violet grid fill. The other annotation targets and their explanatory text agree.
- The source test confirms that the image files exist and that the original automation guidance remains present. 110 unit suites and 1,509 tests passed. The journal generator's `--check`, the annotation manifests and strict OpenSpec validation passed.
