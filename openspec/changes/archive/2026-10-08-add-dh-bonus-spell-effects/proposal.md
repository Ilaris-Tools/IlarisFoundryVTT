## Why

The DH* benefits of Movimento Dauerlauf, Movimento Dauerlauf (Tiergeist), Weg des Windes, and Lied des Wanderers currently exist only in rule text. The GM has to calculate them manually, and Corpofesso does not account for a later change to DH* because it stores its exhaustion interval when cast.

## What Changes

- The four spells gain timed Pre-Effects that multiply the target Actor's **fully calculated DH\***. The Movimento variants and Weg des Windes grant a factor of 2, increasing to 3 and 4 for every two QS of Mächtige Magie. Lied des Wanderers grants a fixed factor of 2.
- The existing semantic modifier system gains a DH\* target and stepped factor amplification. Active effects retain the existing suppression, expiration, and supernatural stacking rules.
- Lied des Wanderers changes from `ziel: "Zone"` to `ziel: "Einzelperson"`. The caster selects one listener through the normal target-selection flow. Its visible spell text explicitly explains the single-target interpretation, that no zone is created, and that the GM decides which listeners qualify within four Schritt and which has the lowest DH.
- A physical-exertion Pre-Effect can set a fixed Actor-system property path as its interval source. Corpofesso sets that path to `system.abgeleitete.dh`. At each eligible Encounter phase, the system rereads the **value at that same path**, so a DH\* buff can change Corpofesso's interval while the effect is active. The mechanism can also be configured for other effects with numeric paths such as `system.attribute.MU.wert` or `system.abgeleitete.ws`; an existing effect does not switch source paths during its lifetime. Counted phases are preserved, and a change in the value can award at most one Erschöpfung at the next eligible phase.
- The general interval for physical exertion, Weg des Windes obstacle checks, and other Lied des Wanderers rules remain table-managed. No feature is removed and no existing data format requires migration; Corpofesso's interval behavior changes in this limited way.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `supernatural-pre-effects`: Semantic Pre-Effects support a DH\* multiplier applied after armor burden and stepped amplification.
- `spell-pre-effect-data`: The four source Items gain DH\* Pre-Effects with their respective durations; Lied des Wanderers uses `Einzelperson` and a visible GM-adjudication note instead of `Zone`.
- `physical-exertion-effects`: An effect can read its interval from a configured numeric Actor-system property at each eligible Encounter phase. Corpofesso configures DH\* as its fixed source path instead of relying permanently on its cast-time value.

## Impact

- Expected files: `scripts/effects/utils/ilaris-modifier-constants.js`, the modifier resolver and Actor preparation paths, `scripts/effects/pre-effects/pre-effects-processor.js`, `scripts/effects/physical-exertion-effects.js`, the Pre-Effect editor, the four DH\* spells and Corpofesso in `comp_packs/zauberspruche-und-rituale/_source/`, and related unit and E2E tests.
- Foundry v14 APIs: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) preparation and embedded effects; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) application and updates; [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) spell sources; [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) and [Combatant](https://foundryvtt.com/api/v14/classes/foundry.documents.Combatant.html) phase timing. Relevant hooks: [`updateCombat`/`updateDocument`](https://foundryvtt.com/api/v14/functions/hookEvents.updateDocument.html), [`combatTurn`](https://foundryvtt.com/api/v14/functions/hookEvents.combatTurn.html), and [`combatRound`](https://foundryvtt.com/api/v14/functions/hookEvents.combatRound.html). Check existing [foundry.utils](https://foundryvtt.com/api/v14/modules/foundry.utils.html) helpers before introducing utilities. No external dependencies are planned.

## Testing Impact

- New unit scenarios: DH* after armor burden; factors 2/3/4 and stacking; expiration and suppression; Lied source target type and visible adjudication text; fixed interval-source paths pointing to DH*, MU, or WS; invalid paths or values; increases and decreases in the value at a fixed path while progress is retained; final phase and concurrent effects.
- Extend existing tests for modifier materialization, Actor preparation, and `physical-exertion-effects` while preserving valid regression expectations.
- New E2E scenario: the four packed spell sources, Lied using ordinary selection of one target without zone placement, visible DH* changes when a buff starts or ends, and Corpofesso reading changing DH* during an Encounter. Keep `e2e-047-corpofesso-exhaustion` as a regression case.
- Environment: local Foundry v14 world `ilaris-e2e-world-v14363-r1`, a GM, Actor/Token, and started Encounter. Add a player client only if the existing target-selection flow requires one. Reuse pack and Encounter fixtures from `e2e/shared/`; promote only generally useful new helpers there.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Limited to the four DH\* buffs, Lied's source target type and visible rule note, and a reusable fixed Actor-system property path for physical-exertion intervals. No general exertion automation or new per-spell recipient validation.
- **Affected requirements:** `supernatural-pre-effects`, `spell-pre-effect-data`, and `physical-exertion-effects` each have a delta spec.
- **API evidence:** The Foundry v14 documentation for Actor, ActiveEffect, Item, Combat, Combatant, relevant Combat hooks, and `foundry.utils` is linked above. Verify exact methods and signatures again during implementation.
- **Testing impact:** Unit and E2E scenarios, test world, and the affected regression case are listed above.
- **Migration/rollback:** The four DH* Items gain Pre-Effects and the Corpofesso source Item gains an interval-source path. Existing effects without that path continue using their stored interval. Rollback removes the new Pre-Effects and path/DH* support, then repacks the sources. No Actor migration is required.
- **UI ordering:** Offer DH\* immediately after GS among prepared modifier targets. Place the Add/Multiply operation beside the modifier value and stepped amplification fields next to the existing Mächtige Magie fields. Add the physical-exertion section after the semantic modifier list and before summon sections for base supernatural Items; its interval-source field appears when enabled. Lied uses the existing target-selection UI; its GM-adjudication note appears in the visible Item text.
- **Notes:** The spell texts also mention a general physical-exertion interval. Its automation is a separate decision. The GM still identifies the eligible Lied recipient and any tie in DH.
