## Context

The shared Pre-Effect editor uses native `<details>` but its summary looks like static chips. Armed effects already persist resolved state in `system.ilarisArmedCombat`, yet the custom ActiveEffectConfig only displays generic modifiers. Spell spheres are flagged `kreatur` Actors and therefore inherit an irrelevant creature stat block. Corpofesso progression is currently queued on `turnStart`; the user now specifies `turnEnd`.

## Goals / Non-Goals

**Goals:** Expose interactive controls and resolved state; make sphere action and blast footprint legible; ensure the `(Tiergeist)` Falkenauge cast contributes to the next ranged attack and consumes one charge; move physical exertion to the end of the owner's initiative phase.

**Non-Goals:** Create a new Actor type, change sphere damage geometry, change the serialized `nextSuccessfulAttack` key, or silently rewrite any live test-world documents.

## Decisions

1. Add a clear chevron and `Öffnen`/`Schließen` affordance to the existing Pre-Effect `<summary>`, with keyboard focus styling. Keep the native disclosure element and its persisted form names.
2. Show a read-only armed summary above the generic modifier editor on the ActiveEffect's Modifikatoren tab, derived from `system.ilarisArmedCombat`. It includes trigger, scope, final AT bonus, optional damage, and current charges. The Effects tab's existing charge column remains. The `(Tiergeist)` UI path exposed an Akrobatik-defense outcome that did not spend the attacker's charge. Route weapon, Akrobatik, and no-defense outcomes through one snapshotted resolution. The defender's client may not own the attacker, so use a one-shot outcome message to resolve on the initiating attacker client's real Actor, following the existing ballistic defense pattern.
3. Keep `type: kreatur` and `flags.ilaris.spellSphere`. Render a compact sphere branch in the existing creature sheet template with name, current scene/Token center, blast profile, effective radius (`diceCount * stepDistance` Schritt), and Detonieren. The radius is exclusive at its outer boundary, matching the blast target filter. Derive display data in sheet context from the linked TokenDocument and existing flag; never cache position in the sphere Actor. If Token is absent, state this and disable detonation rather than giving stale coordinates.
4. Queue physical-exertion actions on the outgoing Combatant's `turnEnd`, before owner-turn duration cleanup. Keep the transition's existing deduplication and retry model. Since the owner-turn processor batches ActiveEffect updates, retain one update batch where possible and protect the last eligible phase from expiration order changes.
5. Verify Ignisphaero concentration via the existing cast/interruption E2E and inspect source/owned spell configuration. No source edit follows solely from a checked checkbox that already reads true.

## UI Acceptance Contract

- Pre-Effect card: obvious disclosure control on the first line, title and chips adjacent, card body below. Closed and open states remain recognizable; keyboard focus is visible.
- ActiveEffect Modifikatoren tab: a `Bewaffneter Kampfeffekt` summary before `Quelle` and `Modifikatoren`; resolved numeric bonus and remaining charges remain visible without navigating raw fields. No false claim that generic modifiers contain the armed bonus.
- Sphere sheet: sphere name/status, current blast center and radius/damage summary, then one prominent Detonieren button. No creature Wunden/Erschöpft, AsP, attributes, attack list, or generic effect rows. Tooltip on Detonieren repeats blast center/radius and is current after Token movement/reopen. Disabled state explains a missing linked Token or spent sphere.

## API Surface

- Existing sheet classes: [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), [ActiveEffectConfig](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActiveEffectConfig.html), [ActorSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ActorSheetV2.html).
- Documents: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html). Use existing embedded-document methods for persistence.
- Hook: [`combatTurnChange(combat, prior, current)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurnChange.html) fires after the database update on all clients; existing authoritative-GM filtering stays in place.
- Helpers: existing `foundry.utils.deepClone`, `foundry.utils.getProperty`, and `foundry.utils.randomID` where needed. Check [community helper guidance](https://foundryvtt.wiki/en/development/api) before adding another utility.

## Testing Strategy

- Pure/unit: end-phase progression and last-phase expiry ordering, unchanged idempotence/rewind, armed sheet summary projection, and sphere display radius/position projection where isolated helpers exist. Use current real modules/spies rather than drifting internal mocks.
- E2E: extend E2E-033 with `(Tiergeist)` using a visible cast and ranged attack; assert visible attack bonus and charge disappearance or decrement. Include a separately owned defender to test permission-safe charge settlement. Compare an owned spell with its source or import a temporary source item; never silently repair a stale owned spell in a test. Re-run E2E-051 concentration interruption and inspect sphere action tooltip and compact sheet at a moved token position. Update E2E-047/052 phase expectations only for the intended start-to-end behavior. Capture actual Foundry screenshots and console errors.
- Test world: private isolated world with GM and player; fixture-created effects, Actors, Tokens, combatants, and messages are removed by recorded IDs. The user's active test world is read-only unless explicitly needed.

## Risks / Trade-offs

- [Phase shift changes first/last tick] → assert no turn-start award and the final outgoing phase settles before expiry.
- [Sphere Token can move while sheet is open] → compute on render and update tooltip on linked Token updates or when sheet reopens; do not claim static cached coordinates are live.
- [Variant failure may be caused by attack route or stale owned item] → reproduce exact player route and compare source/owned Pre-Effect data before changing combat mechanics.

## Migration Plan

No data migration. Existing effects retain their progress and next advance at the next completed owner turn. Rollback restores previous hook placement and template branches. Pack compendiums only if source data genuinely needs correction.

## Open Questions

None. The missing charge consumption was reproduced in the targeted ranged Akrobatik path; E2E and an independent review identified the separate-owner permission boundary.
