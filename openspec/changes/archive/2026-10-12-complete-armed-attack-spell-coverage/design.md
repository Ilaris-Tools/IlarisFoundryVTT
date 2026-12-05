## Context

The existing armed pre-effect stores a base `attackBonus`, separately amplifies `charges`, and materializes a fixed bonus when cast. Both selected source Items have a +2 Mächtige attack improvement in their text but no matching configuration. Runtime verification also found that the Mächtige Liturgie maneuver lacks the `MAECHTIGE_MAGIE` QS contribution present on Mächtige Magie, so Liturgie pre-effects receive zero QS. The `nextSuccessfulAttack` serialized trigger already resolves on every matching attack outcome, so changing its key would create unnecessary migration risk.

## Goals / Non-Goals

**Goals:** Express bonus amplification independently from charges; author both Items; show the actual trigger semantics in the editor; verify the visible cast → charge → attack → consumption path.

**Non-Goals:** Automate Neun Streiche's prior-hit count, change Falkenauge's selected-person targeting, implement Dauerndes Band, migrate old active effects, or redesign the combat dialog.

## Decisions

1. Add `armedCombat.attackBonusAmplification: { amplifiedByMaechtigeMagie: boolean, maechtigBonus: number }`, default disabled/zero. Materialization computes `base attackBonus + max(0, bonus) * max(0, maechtigeQs)`; charge calculation stays independent. This matches the existing charge-amplification pattern. Alternative: encode the bonus as an ordinary ActiveEffect change, but the armed modifier belongs to one attack and must disappear when its charge is spent.
2. Keep the persisted `nextSuccessfulAttack` trigger and change only the editor caption to “Nächster passender Angriff”. Alternative: rename the enum and migrate every stored spell and effect; that changes no gameplay and risks breaking old Items.
3. Put the new checkbox and +QS numeric control adjacent to `AT-Bonus` inside the armed section. Keep trigger, scope, attack bonus, advanced inputs/damage/charge controls in their present order. The Held `Effekte` tab continues to display `Ladungen: 1` before the attack and remove the row after its last charge. No CSS/theme change is planned.
4. Preserve existing helper-level E2E regression tests while adding UI-driven cases for the critical player flow. `page.evaluate` may import compendium fixtures, inspect state, and clean up, but casting and attacking must use visible controls.
5. Add the existing `MAECHTIGE_MAGIE` +1-per-input modification to the Mächtige Liturgie source maneuver. This reuses the common roll-value contract instead of special-casing liturgy names in code. Its existing -4 difficulty contribution remains intact.
6. Normalize armed damage dice from authored Ilaris `W` notation to Foundry Roll `d` notation before evaluation, reusing the established combat damage normalization approach. Keep the source `perInput: "W6"` and the player-facing spell text. A runtime damage click exposed `Unresolved StringTerm 5W6` in v14.

## API Surface

- Existing [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `createEmbeddedDocuments`, `updateEmbeddedDocuments`, `deleteEmbeddedDocuments` methods and [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) on an Actor; existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) documents provide authored pre-effects. The official v14 signatures accept embedded name and data/updates/IDs as used in the current resolver.
- Existing [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html) item sheet renders the editor partial. No new Foundry class is extended, no new Hook event is listened to or triggered, and no new `foundry.utils.*` helper is needed.
- The [community API wiki](https://foundryvtt.wiki/en/development/api) was checked for helper patterns; the existing document methods and current form normalization cover this change without an additional utility.

## Testing Strategy

- Unit: pure-function tests for `materializeArmedCombat` check base, one/two QS, no bonus when disabled, independent charge count, and preserved miss/hit behavior. Source-data tests assert each authored spell and Mächtige Liturgie's QS modification. Editor save/summary tests should cover the new fields if existing patterns expose them.
- E2E: in the dedicated Foundry world, cast each spell through the item sheet and dialogue, inspect its one-charge row, make a matching attack from the actor sheet, and verify the row disappears. Check the attack modifier and Neun Streiche's manually entered bounded damage where the UI exposes them. Capture the rendered effect tab and console errors.
- Use the existing session, actor snapshot and cleanup fixture; restore only test-created IDs and changed actor/chat state.

## Risks / Trade-offs

- Existing deployed effects retain their already materialized attack bonus → Recast after import to receive the corrected bonus.
- UI-driven combat tests need stable baseline equipment and dialogs → inspect nearby E2E cases and use semantic locators and predicate waits.
- The trigger key remains semantically misleading in saved JSON → document this compatibility decision and use the correct visible label.
- Foundry v14 cannot evaluate authored `W` notation directly in the armed damage addend → normalize at the roll boundary and assert a visible 5d6-equivalent damage roll.

## Migration Plan

Repack the three `_source/` Items and restart Foundry. For this beta, refresh existing owned spell and maneuver copies only in the dedicated test world to receive the authored data; no player-world migration is part of this unreleased feature. The added optional field defaults to disabled for old Items. Rollback reverts code and source JSON, repacks, and restarts; existing ActiveEffects can be removed/recast.

## Open Questions

None; the user confirmed selected-person targeting, next matching attack, visible charge consumption, and manual prior-hit entry.
