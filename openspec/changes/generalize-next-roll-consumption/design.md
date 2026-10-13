## Context

`resolveIlarisModifiers` already returns the selected Active Effect components used to build a roll formula. The existing `ilarisArmedCombat` handler snapshots and spends charges for weapon attacks, but skill, attribute, supernatural, and other attacks have no shared post-roll consumption. The casting dialog creates an owned ActiveEffect from each persistent pre-effect. The 32 Mirakel source Items and Aufpeitschender Klang have no such data.

## Goals / Non-Goals

**Goals:** Apply a configured bonus to exactly the next matching completed roll; make all Mirakel and Aufpeitschender Klang usable; leave a visible effect marker until consumption; preserve existing attack charges.

**Non-Goals:** Automatically classify arbitrary narrative activities as physical, automate consequences of every spell in the audit, or consume an effect merely when a dialog is previewed, cancelled, or a nonmatching roll happens.

## Decisions

1. Put `ilarisRollConsumption` on the materialized ActiveEffect, with `remainingCharges`, and keep its existing `ilarisModifiers` as the sole source of the bonus. This keeps modifier stacking and selectors in the current resolver. A shared consumption helper receives a snapshot of selected modifier entries from the evaluated formula and spends each matching effect once after `evaluate_roll_with_crit` succeeds in producing a roll. The snapshot avoids consuming an effect added during the roll. Alternative: consume inside `resolveIlarisModifiers`; rejected because the resolver also powers previews.
2. Complete-roll integration belongs at each existing roll boundary. Skill and attribute rolls use `FertigkeitDialog._executeRoll`; spell and liturgy rolls use `UebernatuerlichDialog`; melee and ranged attacks use their existing attack methods. MR rolls use the existing magic-resistance path. A charge is spent on an attempted roll even on failure, matching armed-attack semantics. A canceled roll or pre-roll hook veto spends nothing. Multiple modifiers from one effect consume one charge together.
3. For Aufpeitschender Klang, author one effect with both `probe` and `at` modifiers. The skill dialog marks physical activity explicitly via an existing or new `koerperlicheAnstrengung` situation choice; attack dialogs supply the attack kind. The marker remains until the first matching roll. For the two “Fertigkeit nach Wahl” Mirakel, present a required cast-time choice drawn from the actor's available skills and persist that skill name in the modifier selector. Other Mirakel use their fixed skill/attribute/MR target.
4. Use Foundry embedded-document writes for charge decrements and deletion. An Item-transferred ActiveEffect is updated on its owning Item; an Actor-owned effect uses the Actor's embedded collection. Reuse the current armed-effect approach and do not mutate document source data directly.

### UI acceptance contract

The two variable Mirakel show a required skill choice in the existing spell-modification section, after target selection and before the cast action. The selected skill remains visible before submission. Aufpeitschender Klang introduces no new panel: the existing skill-dialog situation selector contains the physical-activity choice in its normal position before the roll action. Both choices must remain visible without clipping in the dialog's supported window size.

## API Surface

- Foundry v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html): `appliedEffects`, `updateEmbeddedDocuments`, `deleteEmbeddedDocuments`; [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html): owner of transferred effects; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html): `update` for Item-owned charges. These documented methods are the persistence boundary.
- Foundry Hook events: none added or listened to. Existing `Ilaris.preSkillRoll` and `Ilaris.postSkillRoll` are system-defined hooks, so Foundry's hook-event signatures do not apply; their current argument order stays unchanged.
- `foundry.utils.*`: retain the existing `foundry.utils.randomID()` for effect application IDs. The [community API wiki](https://foundryvtt.wiki/en/development/api) was checked; no generic helper replaces roll-specific semantic matching and post-roll charge consumption.

## Risks / Trade-offs

- [A modifier is suppressed by stacking] → Consume only effects represented in the final selected modifier result, not every eligible ActiveEffect.
- [Two dialogs roll concurrently] → Re-read remaining charges before updating and serialize consumption for the same Actor where feasible; do not allow negative charges.
- [Physical activity is ambiguous] → Require an explicit situation choice for a skill roll, while attacks count as physical by type.
- [A roll is evaluated but chat posting fails] → The roll occurred, so charge consumption follows evaluation and does not depend on chat persistence.
- [Existing attack effects regress] → Keep armed-attack tests and verify that the new helper ignores effects without `ilarisRollConsumption`.

## Migration Plan

No migration of existing effects. Author new `_source/` data, run `npm run pack-all`, and reimport the affected compendium Items into the test world. Rollback removes those authoring fields and the shared handler; pre-existing `ilarisArmedCombat` data remains valid.

## Testing Strategy

Unit tests cover matching, stacking suppression, multi-component single consumption, cancellation, success/failure, repeated charges, Item ownership, and spell/skill/attribute/MR/attack roll boundaries. Data tests validate every Mirakel's intended selector and Aufpeitschender Klang's cross-dialog selector. E2E uses the local Foundry world and lifecycle helper to cast a fixed Mirakel, test an unrelated roll, complete the matching roll, and observe marker removal; repeat for Aufpeitschender Klang with an explicitly physical skill roll.

## Open Questions

None blocking. During apply, verify the exact MR roll boundary and the available skill list for “Fertigkeit nach Wahl” against current code before authoring those profiles.
