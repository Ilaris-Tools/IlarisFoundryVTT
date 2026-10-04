## Context

The four DH* spells currently have `preEffects: null`. The system calculates DH* from Actor data and, for a Held, then accounts for armor burden. The existing semantic modifier resolver supports prepare-phase GS multipliers. Existing Pre-Effect materialization also supports multiplicative Mächtige Magie factors, but its exponential progression does not match the required 2/3/4 progression. Corpofesso currently stores `system.ilarisPhysicalExertion.interval` at cast time and counts Encounter phases against that snapshot.

## Goals / Non-Goals

**Goals:**

- Apply four timed DH\* buffs with the specified amplification and existing supernatural stacking.
- Multiply DH\* after armor burden, before its displayed and subsequently used value is read.
- Support a configurable numeric Actor-system property as a physical-exertion interval source, and configure Corpofesso to read current DH\*.
- Represent Lied des Wanderers as an ordinary single-person target and document the GM's listener decision in the visible spell description.

**Non-Goals:**

- Automate the general interval for physical exertion.
- Automate Weg des Windes obstacle checks or other Lied des Wanderers effects.
- Automatically determine Lied des Wanderers range, listener eligibility, or the listener with lowest DH\*.
- Change Encounter timing or effect expiration outside Encounters.
- Switch an ActiveEffect's interval-source path during its lifetime.

## Decisions

### 1. Represent DH\* as a semantic prepare-phase multiplier

Add target `dh` with `operation: "multiply"`, `phase: "prepare"`, and `stacking: "strongest-supernatural"`. The resolver handles disabled or suppressed ActiveEffects and the existing world stacking mode as it does for GS. Apply the factor after each Actor type calculates DH\*; for a Held this is after armor burden. The common Actor path and creature path both need target support. A native Foundry change to `system.abgeleitete.dh` is unsuitable because later preparation can overwrite it or apply it at the wrong calculation stage.

### 2. Materialize capped additive steps on the factor

The source Pre-Effects specify base factor 2 and an increase of 1 for every two QS of Mächtige Magie, capped at factor 4. Store the resulting finite positive factor when creating the ActiveEffect; do not recalculate QS later. Keep the existing exponential `maechtigFactor` behavior for other spells. A separate materialization mode or distinct fields must prevent `maechtigBonus` from treating this sequence as formula concatenation. The editor presents DH\* after GS, exposes the existing Add/Multiply operation beside the modifier value, and places the step fields beside Mächtige Magie. Saving and reopening preserves every field. The stacking comparison uses the materialized factor.

### 3. Source data and recipient selection

Movimento Dauerlauf and its Tiergeist variant each use `baseDuration: 7680` (8 hours), Weg des Windes uses `23040` (1 day), and Lied des Wanderers uses `7680`, each with `durationType: "ownerTurns"`. The first three Items use the 2/3/4 progression. Lied uses a fixed factor of 2. Change its source field `system.ziel` from `Zone` to `Einzelperson`, then use the ordinary target-selection flow to choose one listener. Do not create a zone or a Lied-specific recipient guard in the Pre-Effect processor. Keep the original rules text and append a concise German note in `system.text`, which both GM and player can inspect: this spell is resolved as a single target and creates no zone; the GM decides who counts as a listener within four Schritt, which eligible listener has the lowest DH, and any tie; only the selected listener receives the effect.

### 4. Bind an interval source when creating the effect; reread its value

A Pre-Effect may configure `physicalExertion.intervalSource` as a dotted path within `actor.system`. Copy that path to `system.ilarisPhysicalExertion.intervalSource` on the created ActiveEffect. The syntax is a full `system.…` path to a scalar numeric property, such as `system.abgeleitete.dh`, `system.attribute.MU.wert`, or `system.abgeleitete.ws`. The path is selected once by the source Pre-Effect and stays fixed for the resulting effect. These examples show that the mechanism is reusable; Corpofesso itself always uses `system.abgeleitete.dh`. The current editor has no physical-exertion section: add an enabled section for base supernatural Items immediately after the semantic modifier list and before summon sections, then show the interval-source field inside it. Do not expose this section for spell forms or maneuvers.

At each eligible forward owner phase, the existing GM-authoritative processor uses `foundry.utils.getProperty(actor, intervalSource)` to read the **current prepared value at that fixed path**. A finite positive numeric value is floored and clamped to at least 1; this is the effective interval. Effects without `intervalSource` keep using their valid stored `interval` for backward compatibility. An effect with an invalid or missing configured path or value does not advance or award Erschöpfung that phase; expose a useful diagnosis without a notification every round. Store the initial interval snapshot when creating the effect for inspection, but do not use it as the later threshold when a source path is configured.

Changing the **value**, such as DH\* when a buff starts or ends, does not reset progress. Increment progress at most once per phase. If it reaches or exceeds the current threshold, award exactly one Erschöpfung and reset progress to zero. An increased value delays the next award. Preserve the existing processing order (physical exertion before natural effect expiration at the turn boundary), deduplication, independent concurrent effects, and pause outside started Encounters. Any interval display should show the effective value rather than present the stored snapshot as the current threshold.

## API Surface

- Classes/documents: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) (`prepareData`, `update`, embedded effects), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) (`update`, suppression, stored system data), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) (spell source), [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) and [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html) (Encounter phases). No new [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) range logic is planned.
- Hooks: The existing `updateCombat` listener follows [`updateDocument(document, changed, options, userId)`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html). Existing turn processing also uses [`combatTurn(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html) and [`combatRound(combat, updateData, updateOptions)`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html); `updateOptions` carries `direction`/`worldTime`. No new hook type is planned. Reverify these signatures against v14 before implementation.
- Utilities: Use [foundry.utils.getProperty](https://foundryvtt.com/api/v14/modules/foundry.utils.html) for the configured Actor-system path. Check existing Collection/Document methods and `deepClone`/`mergeObject` before writing copy or merge utilities. Check the [community wiki](https://foundryvtt.wiki/en/development/api) for applicable patterns; the official API remains authoritative.

## Testing Strategy

- Unit-test 2/3/4 materialization at 0/1/2/3/4 and higher QS, invalid values, stacking comparison, and editor roundtrip. Extend `scripts/effects/pre-effects/_spec/pre-effects-processor.spec.js` and `scripts/effects/utils/_spec/ilaris-modifier-resolver.spec.js`. Use a pure function for factor calculations and the real resolver with Foundry boundary mocks.
- Test Actor preparation for a Held with armor burden and for a creature, both stacking modes, disabled/suppressed effects, and expiration. Assert the observable final DH\*.
- Extend `scripts/effects/_spec/physical-exertion-effects.spec.js` and Combat hook tests with separate effects configured for DH\*, MU, and WS; invalid paths/values; snapshot compatibility; a changing **value at an unchanged path** with existing progress; concurrent effects; final active phase; rewind; and no Encounter. Prefer `jest.spyOn` on real system modules and mock only Foundry boundaries.
- Check the four DH* source Items and Corpofesso in `scripts/effects/pre-effects/_spec/supported-spell-data.spec.js`. For E2E, use `PackAndRestart` in the local test world, observe a buff start and expire, and follow Corpofesso through Encounter phases while DH* changes. Re-run `e2e-047-corpofesso-exhaustion` and reset fixtures using existing `e2e/shared/` patterns.

## Risks / Trade-offs

- **Lied recipient selection:** The current source says `Zone`, which would route the spell through zone behavior despite benefiting one listener. → Change the source to `Einzelperson`, use normal selection of one target, and show the GM-decision note in `system.text`. Verify the packed Item and runtime cast use no zone placement.
- **Invalid Actor-system path or value:** Actor data may be incomplete. → Accept only `system.…` paths and finite positive numeric values. Pause an effect with an invalid configured source; only legacy effects without a source use their stored interval.
- **DH\* changes during Corpofesso:** A lower value can leave existing progress above the new threshold. → Settle once at the next eligible phase, without retroactive multiple awards.
- **Long durations:** Hours and days use the existing owner-turn model. → Verify phase expiration in E2E; manual expiration outside Encounters remains existing behavior.

## Migration Plan

Edit the four DH* spell `_source/` Items, including Lied's `system.ziel` and `system.text`, plus Corpofesso's `_source/` Item. Run `npm run pack-all` through `PackAndRestart` and inspect packed data. New semantic modifiers are limited to the four DH* Items. Existing effects without `intervalSource` remain readable and use their stored interval. To roll back, revert the source Pre-Effects, Lied target/text changes, path configuration, and DH\* support, then repack. Existing Actors need no migration.

## Open Questions

None block implementation. Automating the general physical-exertion interval would be a separate change.
