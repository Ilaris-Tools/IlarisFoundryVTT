# Manual beta review: D03 and E02–E07

Review of the reported symptoms against checked-in code, specifications and existing tests. The screenshots are user-provided runtime observations. No independent Foundry reproduction was performed for this review; hypotheses below are not presented as proven runtime causes. The test world may differ from checked-in compendium sources.

## D03 — Sphere detonation and concentration

Confirmed by code inspection: `scripts/effects/pre-effects/spell-spheres.js` marks the sphere spent but distributes damage before its concentration provenance is removed. `scripts/effects/concentration-lifecycle.js` can still find the detonating application, so self-damage can prompt a check for a sphere that has already exploded. `e2e/cases/e2e-051-ignisphaero-sphere/e2e-051-ignisphaero-sphere.spec.ts` places the caster outside the blast and does not cover this case. Other active concentrations and self-damage must still work. Change: `end-sphere-concentration-before-detonation-damage`.

## E02 — Pandämonium duplicate prompt

The screenshots show two GE prompts. A plausible code path exists: Foundry's moveToken hook runs on every connected client, and GM-local handling plus forwarded handling can both reach zone processing; deduplication in `scripts/combat/zones/zone-lifecycle.js` only lasts while processing is in flight. The precise cause needs multi-client reproduction. The existing Pandämonium E2E checks presence rather than exactly one prompt. Preserve distinct movements and separate turn-end damage; coordinate with G01 authority work. Change: `prevent-duplicate-zone-resistance-prompts`.

## E02 — Wall preview position

The observed position difference is not yet explained conclusively. Successful finalization ordinarily reads the preview shape, while changing a structured form intentionally invalidates the draft; the player request path also discards local state before the GM's final result is known. The existing wall E2E creates its Region directly rather than testing the full visible placement-to-cast path. Reproduce both GM and player paths and compare actual position, dimensions and rotation. Change: `fix-zone-placement-and-touch-range`.

## E04 — Protective circle placement

The checked-in Schutzkreis gegen Untote has a freely placed circle with range zero; `validateZonePlacement` measures from the caster's centre. A pivot outside that zero-distance position is therefore rejected. The four-step radius describes the circle's size, not casting range. Separately, the documented Berührung-to-two-step `Reichweite erhöhen (M)` maneuver currently supplies a roll penalty but no effective zone-range bonus. The supplied screenshot alone does not establish whether the maneuver was selected. The existing target-filter E2E creates a Region directly and does not test interactive range. Change: `fix-zone-placement-and-touch-range`.

## E05 — Zone identification and damage chat

Confirmed by code inspection: `createZoneRegionData` names regions generically, while the instant damage path has source context upstream but does not include it in the final wound or no-wound message. Distinguishable zone summaries in normal play and an escaped source name on damage messages would address the report. Existing generic zones should use their spell provenance where possible; visibility and ordinary token interaction must be respected. Change: `identify-zones-and-damage-sources`.

## E07 — Aeolitus defense order

Confirmed by code inspection: Aeolitus has both a ballistic profile and a zone, but selected-actor ballistic defense and zone-target effect resolution follow separate paths. The latter can issue KK resistance without waiting for defense. Existing E2E-038 covers downstream resistance but does not establish actual defense-first behavior. The initial attack needs per-target defense, followed by resistance only on a hit or declined defense. Whether later Langer Atem triggers also require defense is a separate rule question and must not be silently decided. Change: `resolve-ballistic-zone-defense-before-effects`.
