# Runtime Verification: fix-beta-review-regressions

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** `feature/effect-extension-2` working tree before this change's commit

## Applicability

This change affects the combat result, spell dialogs, ChatMessages, authenticated Actor updates, GM-created Actors, and Scene Regions. Those document and player paths require Foundry runtime checks.

## Traceability

| Case  | Requirement / task                                                                    | Player-visible behavior                                                                                                            |
| ----- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| RV-01 | Existing combat LEP-healing requirement; task 4.3                                     | Balsam removes accumulated LEP damage.                                                                                             |
| RV-02 | Zone authentication, source-bound draft, and draft acknowledgment scenarios; task 4.1 | An owner places and immediately casts a Zone after the dialog confirms placement; the GM creates the Region from the source spell. |
| RV-03 | Sphere authentication and replay scenarios; task 4.2                                  | An owner's Ignisphaero cast creates one sphere; replay creates none.                                                               |
| RV-04 | Existing Zone/sphere lifecycle requirements; tasks 4.1–4.2                            | Existing GM casts, duration, concentration, and Zone triggers still work.                                                          |
| RV-05 | Existing default damage-type requirement; task 4.3                                    | Normal combat damage still resolves. Exact silent fallback is covered by Jest.                                                     |

## Preconditions and baseline

- GM `e2e-gm`, player `e2e-player`, Scene `NUEDEFAULTSCENE0`, and baseline Actor `HatAlles` in the named E2E world.
- Source spells: `Balsam Salabunde`, `Ignisphaero`, and `Wand aus Dornen` from `Ilaris.zauberspruche-und-rituale`. Tests embed temporary spell copies and save their IDs.
- The multiplayer cases temporarily grant the player Actor ownership, set sufficient Astralenergie, and use the Actor's existing Scene Token. The Zone case temporarily enables target selection.
- `node utils/foundry-lifecycle.mjs Restart` refreshed code; `Status` returned ready before each E2E invocation. No compendium `_source/` data changed, so packing was not required.
- Consulted official Foundry v14 Actor, Item, ChatMessage, Scene, Region, and `updateDocument` hook API documentation plus the community API guide. The hook's fourth `userId` is the authenticated requester; socket payload identity is not trusted.

## UI acceptance contract

No rendered layout or theme change. Existing Actor sheet, supernatural dialog, Zone placement control, and chat controls remain the visible player path. UI ordering and screenshots are not applicable to this behavior-only change.

## Cases

### RV-01 — Balsam in wound and LEP modes

- **Trace:** combat LEP healing; task 4.3.
- **Status:** pass.
- **Visible player path:** Open `HatAlles`, select Balsam and the target, then click the casting control. The same case runs with normal wounds and with `lepSystem` enabled.
- **Expected visible result:** Healing chat output; accumulated `system.gesundheit.wunden` decreases and stops at zero.
- **State corroboration:** The test reads the target Actor before/after and checks the respective chat healing amount and zero floor.
- **`page.evaluate` use:** fixture setup, dice control, state inspection, and cleanup; the cast is a browser click.
- **Evidence:** `e2e/cases/e2e-030-pre-effect-healing/e2e-030-pre-effect-healing.spec.ts` — 2 passed.
- **Cleanup:** Restores Actor snapshot, LEP and damage-type settings, target selection, dice, and chat.

### RV-02 — Authenticated player Zone and rejected draft behavior payload

- **Trace:** zone delta scenarios; task 4.1.
- **Status:** pass.
- **Visible player path:** Open the owned caster sheet and Zone spell, use the placement control on the canvas, then click the cast control as soon as the dialog confirms placement. The test has no separate GM draft wait.
- **Expected visible result:** The dialog confirms Zone placement and the GM Scene gains one persistent Region.
- **State corroboration:** The Region has the source spell's circle profile and empty Pre-Effects. A later player request containing an extra Region behavior produces a draft with zero behaviors and the source-generated name.
- **`page.evaluate` use:** fixture setup, state inspection, cleanup, and the deliberate forged-request edge case; the normal Zone placement and cast use browser controls.
- **Evidence:** `e2e/cases/e2e-059-authenticated-spell-requests/e2e-059-authenticated-spell-requests.spec.ts` — Zone case passed after the draft acknowledgment change. `scripts/combat/zones/_spec/zone-lifecycle.spec.js` verifies readiness remains unresolved until the matching Region arrives.
- **Cleanup:** Removes only Regions created after the case's baseline IDs, then restores Actor, ownership, settings, chat, and paused state.

### RV-03 — Authenticated player sphere and replay

- **Trace:** sphere delta scenarios; task 4.2.
- **Status:** pass.
- **Visible player path:** Open the owned caster sheet and Ignisphaero dialog, then click the cast control.
- **Expected visible result:** The spell appears in chat and the GM creates one sphere Actor and Token.
- **State corroboration:** Successful cast evidence is consumed. Repeating a complete request for the same cast with a new application ID leaves the sphere count at one. A legacy `createSpellSphere` socket payload reaches an independent GM-side observer but causes no second sphere.
- **`page.evaluate` use:** fixture setup, state inspection, cleanup, and the deliberate replay edge case; the normal cast uses the dialog control.
- **Console/page errors:** Both clients are monitored; none occurred in the passing case.
- **Evidence:** `e2e/cases/e2e-059-authenticated-spell-requests/e2e-059-authenticated-spell-requests.spec.ts` — sphere case passed.
- **Cleanup:** Removes the sphere Token (which automatically removes its Actor), its timer effect, embedded spell, ownership, request flag, chat, and changed Actor state.

### RV-04 — Existing Zone and sphere behavior

- **Trace:** lifecycle regression; tasks 4.1–4.2.
- **Status:** pass.
- **Evidence:** `e2e-038-spell-zone-lifecycle` and `e2e-051-ignisphaero-sphere` — 15 passed together. These cover Zone authoring, form resolution, placement, combat triggers, passive effect changes, sphere detonation, concentration loss, and expiry.
- **Cleanup:** Existing suites restore their world fixtures and assert baseline state.

### RV-05 — Existing visible combat and damage-type fallback

- **Trace:** default damage-type requirement; task 4.3.
- **Status:** pass.
- **Visible player path:** The existing E2E attack selects a target, resolves defense, and rolls damage through the combat dialog.
- **State corroboration:** The target's wound result and chat resolution match the rolled damage. Focused Jest cases verify absent and `NORMAL` keys silently resolve to Profan, including a conflicting registry entry, while a genuinely missing named key warns once.
- **Evidence:** `e2e-010-zielauswahl-verteidigung-schaden` — 1 passed; `scripts/combat/_spec/shared_dialog_helpers.test.js` — 83 passed in the focused run.
- **Limit:** The visible attack case does not independently change the weapon to each fallback sentinel; that exact warning contract is asserted at the shared resolver boundary.

## Teardown record

Passing cases restored Actor snapshots and settings, removed their temporary embedded Items, Regions, sphere Actor/Token, effects, and chat messages. The multiplayer tests assert the published Actor baseline after cleanup. Earlier failed diagnostic runs exposed a double-delete race in sphere teardown; the final cleanup uses the Token-driven Actor removal and passed.

## Final assessment

All required runtime cases passed. After the draft acknowledgment fix, `npm test` passed 84 suites and 1190 tests, and `npm run lint` passed. Remaining trust boundary: a modified Foundry client can forge its own roll or cast ChatMessage; the GM verifies authenticated ownership, source data, and observed cast evidence, but this is not a server-authoritative dice protocol.

An independent final review found and then rechecked the draft creation race. Its final gate was `PASS_WITH_NOTES`, with only the documented client-generated cast evidence limitation remaining.
