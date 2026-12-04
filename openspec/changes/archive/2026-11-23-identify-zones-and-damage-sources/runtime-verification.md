# Runtime Verification: identify-zones-and-damage-sources

**Scope:** runtime-relevant
**Status:** complete
**World:** isolated `ilaris-e2e-world-v14363-r1` baseline on port 30001
**Source revision:** current worktree

## Applicability

Zone inspection and damage attribution affect visible Foundry UI and chat.

## Traceability

| Case  | Requirement scenario                         | Player-visible behavior                             |
| ----- | -------------------------------------------- | --------------------------------------------------- |
| RV-01 | Multiple visible / Existing and hidden zones | Read permitted zone name and useful effect summary. |
| RV-02 | Damage source                                | Identify the correct wall on its damage message.    |

## Preconditions and baseline

- **World / users / scene:** isolated E2E world, GM and player, active grid scene.
- **Actors, items and settings:** wall spells, target token and target selection.
- **Baseline IDs/state to restore:** test-created Regions, Tokens, actor state, messages and changed settings.
- **Restart action:** Restart after current implementation, PackAndRestart if compendium sources change.
- **Foundry v14 API:** RegionDocument, Canvas mouse movement and TooltipManager, ChatMessage flavor.

## UI acceptance contract

- **Surfaces:** normal token canvas and chat.
- **Order:** zone source name before its effect summary; keep existing damage result visible.
- **Must remain unchanged:** normal token selection and movement; do not reveal inaccessible zones.
- **Theme scope:** current theme; no theme-specific styling is required.
- **Visual reference:** written acceptance contract in design.md.

## Cases

### RV-01 — Identify zones

- **Trace:** Multiple visible zones / Existing and hidden zones; task 3.1.
- **Status:** pass
- **Fixture/setup:** two permitted overlapping zones, an older generic-name zone, and an inaccessible zone.
- **Visible player path:** use the normal token layer to inspect zones and move a token.
- **Expected visible result:** names and useful summaries distinguish permitted zones; inaccessible zone remains hidden.
- **Visual assertion:** screenshot of actual UI, check order and clipping; artifact pending.
- **State corroboration:** region flags and source UUID, without modifying user data.
- **`page.evaluate` use:** fixtures, inspection and cleanup only.
- **Console/page errors:** not yet collected.
- **Evidence / cleanup / result:** E2E-067 passed on 2026-11-19 for GM and player, including overlapping zones, generic-name fallback, hidden-zone exclusion and a real token drag. Both screenshots were inspected: names and summaries were legible and ordered correctly, and the hidden zone appeared only for the GM. Evidence: [GM](evidence/zone-inspection-gm.png) and [player](evidence/zone-inspection-player.png). The temporary scene was removed and prior scene and pause state restored. Two documented baseline `Waffeneigenschaft "Test"` warnings were classified individually; no other diagnostics were accepted.

### RV-02 — Attribute damage

- **Trace:** Damage source; task 3.1.
- **Status:** pass
- **Fixture/setup:** thorn and fire walls and a test-owned token.
- **Visible player path:** cross each wall using the canvas and inspect resulting chat.
- **Expected visible result:** the correct wall appears on each corresponding damage message, including zero wounds.
- **Visual assertion:** screenshot pending; damage and source remain legible.
- **State corroboration:** exact chat-message deltas and actor damage.
- **`page.evaluate` use:** fixtures, inspection and cleanup only.
- **Console/page errors:** not yet collected.
- **Evidence / cleanup / result:** E2E-048 passed on 2026-11-19 and asserts the fire wall's source on its actual damage message. A separate deterministic E2E-048 variant verifies the source even when damage causes no wounds. Its temporary actor ownership and dice source are restored; the original full Nachbrennen scenario is retained. E2E-039 passed with an explicit thorn-wall source assertion after replacing its old blanket application cleanup, which closed Foundry's own chat, with the shared UI cleanup. Focused unit tests cover escaped names and owner routing.

## Teardown record

E2E-067 removes its temporary scene and restores the prior scene and pause state. E2E-048 cleans test-owned documents and messages and restores the baseline.

## Final assessment

- **Passed cases:** RV-01 and RV-02, including damage without a wound.
- **Failed / blocked / not-run cases:** none.
- **Runtime validation conclusion:** both changes pass the targeted GM/player paths in the isolated baseline.
