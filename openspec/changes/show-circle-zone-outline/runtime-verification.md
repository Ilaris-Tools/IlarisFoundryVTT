# Runtime Verification: show-circle-zone-outline

- **Scope:** runtime-relevant
- **World:** isolated `ilaris-showcase-story` on port 30152, with a separate Ilaris system copy
- **Source:** current worktree

## UI acceptance

The circular line sits above Foundry's tinted grid coverage. The radius label, selection frame and native editing handles remain readable and usable. A circle and its fill track the cursor during positioning or movement. The previous footage is the visual baseline. Foundry sheet themes are outside this canvas change.

## Cases

| Case                                                                                     | Result  | Evidence                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Square-grid placement, committed and selected display                                    | Pass    | Real spell dialog and scene controls in `e2e/cases/e2e-showcase-story/pandemonium-capture.spec.ts`. Checked the recording for the circle, tint, radius label and rectangular selection bounds together. Evidence: `.tmp/showcase-story-results/circle-outline-44.png`.                                                                                  |
| Drag, reload and movement through the Zone                                               | Pass    | The capture case passed against the final implementation. The center moved from x=650 to x=750 and persisted after reload with radius 200 px (two scene units). Dragging the target produced the GE prompt. The case restored fixture state and removed its Region. Evidence: `.tmp/showcase-story-pand/outcome.png`.                                   |
| Passive damage and movement marker regression                                            | Pass    | `e2e-041-pandemonium-zone.spec.ts` passed against the isolated `ilaris-e2e-world-v14363-r1` on port 30152. The test retains the prior effect and marker assertions and also checks the rendered radius and native coverage mode. Its initial attempt against the showcase world stopped at the baseline world-ID assertion.                             |
| Hex, gridless, visibility and cone comparison                                            | Pass    | The second E2E-041 test checks that the renderer adds a circle on hex and gridless scenes, leaves the cone alone and clears the line when the Region is out of the GM's current layer visibility. The temporary Scene and its Regions were deleted and the original Scene was restored. Both E2E-041 cases passed with the suite's client error checks. |
| Cancel during drag, exact square-grid boundary cell classification and player visibility | Not run | The native coverage path is unchanged, and the test verifies the coverage mode and appearance without asserting individual square-grid cells. The visibility test covers the GM's layer behavior only.                                                                                                                                                  |

The visible path uses Playwright mouse and dialog actions. Browser evaluation is used for fixture setup, inspection, cleanup and reproducible dice. The showcase capture does not collect every client diagnostic. The first full unit run passed 110 suites and 1,509 tests. The final focused outline suite passed three tests. Lint and strict OpenSpec validation passed. The revised showcase video now uses the capture with the circular outline. The untested cases above remain open.
