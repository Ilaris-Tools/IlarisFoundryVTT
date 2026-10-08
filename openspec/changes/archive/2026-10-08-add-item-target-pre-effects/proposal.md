## Why

Supernatural Pre-Effects can modify Actors and summon Items, but they cannot apply a temporary buff or debuff to an existing Item. _Bannschwert_ already selects a weapon, yet its custom enchantment flag does not change the attack's `PROFAN` damage type to `MAGISCH`. A Foundry v14 runtime probe showed that a non-transferred Active Effect targets its owning Item and can change `system.rs`, but Ilaris does not apply that change during normal Item preparation.

## What Changes

- Add a reusable Pre-Effect operation that selects one Actor-owned Item and creates an Item-owned Active Effect. Non-transferred changes affect the selected Item's prepared system values, preserve its source values, and expire or release without changing unrelated Items. Numeric changes may be positive or negative.
- Permit a separate, explicitly transferred Item effect for a carrier-wide Actor modifier when needed. A weapon-specific modifier must additionally match the weapon used for the roll; transfer alone must not make it apply with other equipment.
- Give weapons a prepared damage type, defaulting to `PROFAN`, and have melee and ranged attacks use it. Re-author _Bannschwert_ so its selected weapon deals `MAGISCH` damage while its existing +2 banishment benefit remains limited to that weapon and the explicit banishment action.
- Author _Adamantium Erzstruktur_ as a representative Item buff for hardness, weapon damage, and armor RS, including its reviewed Mächtige-Magie scaling. Verify a negative numeric Item effect with a test fixture; do not infer _Eisenrost und Patina_'s staged damage state from a simple penalty.
- Preserve existing `flags.ilaris.weaponEnchantments` applications until their normal expiry or release. New casts use Item Active Effects; the previous flag format is read only for compatibility. This modifies existing _Bannschwert_ behavior and adds Item targeting; no existing spell functionality is intentionally removed.

## Capabilities

### New Capabilities

- `item-target-pre-effects`: Selection, materialization, preparation, provenance, stacking, and lifecycle of Active Effects on existing Actor-owned Items.

### Modified Capabilities

- `weapon-enchantments`: _Bannschwert_ changes the selected weapon's actual damage type to `MAGISCH` while retaining weapon-scoped banishment and legacy enchantment compatibility.
- `spell-pre-effect-data`: _Bannschwert_ and _Adamantium Erzstruktur_ receive reviewed Item-target Pre-Effect source profiles.

## Impact

- Foundry APIs: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) embedded-document APIs, and [TypeDataModel](https://foundryvtt.com/api/v14/classes/foundry.abstract.TypeDataModel.html). Existing combat-turn integration is reused; no new Foundry Hook event is proposed. Data preparation and source isolation use `foundry.utils.deepClone` and path helpers, subject to v14 API/wiki verification.
- Ilaris surfaces: supernatural Pre-Effect authoring and cast dialogs, Item model/preparation, weapon and armor calculation, melee/ranged damage routing, Item Active Effect display/release, combat-turn expiry, and the two spell `_source/` files. No external dependency is planned.

## Testing Impact

- New unit scenarios: Item-target resolution and rejection of missing/foreign Items; non-transferred `ADD`, negative `ADD`, `MULTIPLY`, and `OVERRIDE`; Item source preservation and recomputation; multiple independent applications, expiry, and release; transfer versus Item-only behavior; exact-weapon banishment filtering; default and overridden weapon damage type; _Adamantium_ scaling.
- Existing tests to update: `scripts/effects/pre-effects/_spec/weapon-enchantments.spec.js`, `pre-effects-processor.spec.js`, `supported-spell-data.spec.js`, weapon/armor calculations, and combat damage-type tests. Add a focused Item-effect preparation unit spec rather than mocking system-internal modules.
- E2E: extend `e2e-049-weapon-enchantments` to cast _Bannschwert_, inspect the Item Active Effect, resolve a normal `MAGISCH` attack and the selected-weapon banishment bonus, then release it; add a visible _Adamantium_ Item-selection and numeric buff/expiry case. Re-run `e2e-010` damage routing and `e2e-036` damage-type regression cases. Use the dedicated `ilaris-e2e-world-v14363-r1` GM and its existing Actor-owned weapon/armor fixtures; promote shared Item-selection helpers to `e2e/shared/` only if reused across cases. Run `PackAndRestart` after `_source/` changes.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** One reusable operation for existing Actor-owned Items, plus two reviewed spells. Staged Item damage and broad Item spell conversion are excluded.
- **Affected requirements:** The new `item-target-pre-effects` capability and the existing `weapon-enchantments` and `spell-pre-effect-data` capabilities each have delta specs with observable scenarios. The existing weapon-enchantment requirement is copied in full and extended.
- **API evidence:** The [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), and [TypeDataModel](https://foundryvtt.com/api/v14/classes/foundry.abstract.TypeDataModel.html) APIs identify the document and preparation surfaces. A live Foundry v14 probe confirmed Item-target application and unchanged source values, but also showed that normal Ilaris preparation currently omits non-transferred Item changes. The precise safe preparation point and combat-turn Hook signature are required implementation checks, not assumed facts.
- **Testing impact:** Dedicated unit and E2E tasks cover selection, change modes, source isolation, lifecycle, transfer scope, damage routing, both spells, and legacy compatibility. Existing tests remain regression evidence.
- **Migration and rollback:** New weapon fields have defaults; legacy enchantment flags remain readable until release or expiry, and no bulk migration is required. Restoring prior spell profiles and damage routing plus removing newly created Item effects rolls back the behavior without rewriting Item source fields.
- **UI ordering:** The cast flow presents eligible owned Items in stable name order, validates the selected ID, then applies the effect. German-facing choices and errors are required; no other UI ordering change is proposed.
- **Notes:** The Item preparation point and optional _Adamantium_ choices require direct API and current cast-input verification during apply. The tasks make these checks explicit; neither is a blocker to a testable proposal.
