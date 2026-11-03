# Runtime Verification: clarify-elemental-side-effects-and-ballistics

**Scope:** runtime-relevant
**Status:** complete
**World:** `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30000`
**Source revision:** working tree after `8ac8cc19`

## Applicability and traceability

This change affects damage resolution, the spell and cast dialogs, and the actor Effects tab.

| Case  | Requirement / task                            | Player-visible behavior                                                                                          |
| ----- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| RV-01 | Inherited versus additional side effects, 3.1 | Ignifaxius explains that Feuer inherits Nachbrennen; a stale explicit selection does not create a second prompt. |
| RV-02 | Ballistic visibility, 3.1                     | The spell and cast dialogs expose the ballistic profile.                                                         |
| RV-03 | Nachbrennen details, 3.1                      | The effect row explains its wound and remaining owner turns.                                                     |

## Preconditions and baseline

Use HatAlles and the Ignifaxius source. E2E-042 refreshes a temporary owned copy from the source and then inserts the legacy duplicate selection only into its test fixture. E2E-043 creates/removes its own target effect. The wrapper saves and restores the user's pre-existing world changes. Foundry was restarted and checked with `Status`. Consulted Foundry v14 Item, Actor, ActiveEffect, ItemSheetV2 and foundryvtt.wiki helper guidance.

## UI acceptance contract

The spell sheet puts inherited effect information beside the damage change and labels independent selections below it. The ballistic flag is visible with spell fields; the cast dialog states the effective profile. The actor Effects tab includes the Nachbrennen rule and remaining turns in its existing row. Inspect dark-theme layout and clipping.

## Cases and evidence

- **RV-01 — pass:** E2E-042 opens the spell sheet, checks `Feuer → Nachbrennen`, uses a stale owned copy and asserts one resistance prompt after a visible ballistic hit. Unit integration tests also assert no second ChatMessage. Evidence: `e2e/cases/e2e-042-ballistic-spell-resolution/e2e-042-ballistic-spell-resolution.spec.ts` and `evidence/ballistic-dialog.png`.
- **RV-02 — pass:** E2E-042 checks the ballistic checkbox and performs the attack from the rendered cast dialog through the defense choice. The successful-defense case confirms no target Pre-Effect. Evidence: the same spec and dialog screenshot.
- **RV-03 — pass:** E2E-043 opens the actor Effects tab and asserts “Noch 4 eigene Züge” and “1 Wunde” before extinguishing only Nachbrennen. Evidence: `e2e/cases/e2e-043-nachbrennen-effect/e2e-043-nachbrennen-effect.spec.ts` and `evidence/nachbrennen-effect.png`.

## Teardown and final assessment

The cases remove their temporary token/effects, restore actor snapshots, dice source and settings, and clear their chat. The wrapper restores original world IDs and health. The focused E2E cases, complete Jest suite and lint passed. No unexpected browser diagnostic was reported by these cases. Existing owned spells remain unchanged until their owner updates them; the runtime de-duplication covers legacy copies.
