## Why

Bannschwert and Brazoraghs Hieb each state `16 AsP, davon 4 gAsP`; Waffenweihe states `8 KaP, davon 2 gKaP`. Current casting spends the normal energy but the weapon enchantment does not reserve or release the stated bound amount. The Actor already supports gAsP/gKaP, and creature summoning has a related binding lifecycle.

## What Changes

- Support explicitly configured bound AsP or KaP for persistent item-target enchantments, with editable and inspectable authoring and in-game feedback.
- On a successful and actually applied enchantment, reserve the specified bound portion once for the caster and associate it with the enchantment application, not each individual ActiveEffect. The usual cast cost continues to be paid once; the bound portion is not an additional current-energy cost.
- Release precisely that application's reservation once when its enchantment is removed, replaced, or otherwise ends, including relevant direct deletion and ownership cases; do not refund spent current energy.
- Configure the existing Bannschwert, Brazoraghs Hieb and Waffenweihe base enchantments; preserve all unrelated spell fields and document supported/manual boundaries. Do not silently charge already-active legacy effects without reliable provenance.
- Reuse or extract the existing creature-binding lifecycle where appropriate. Explicitly handle Actors without supported bound fields, insufficient capacity, failures, duplicates, caster/target ownership and concurrent operations without partial orphaned reservations.
- Bound energy must come from the caster: Blutmagie and Verbotene Pforten cannot supply gAsP. If a combination cannot be handled reliably, report its manual boundary explicitly rather than silently applying an incorrect reservation.

## Capabilities

### New Capabilities

- `item-enchantment-bound-resources`: Spell-defined gAsP/gKaP binding, provenance, release and authoring for supported persistent Item enchantments.

### Modified Capabilities

None; existing item-target and creature-summon behavior remains required.

## Impact

Pre-effect model/editor, casting and item-effect lifecycle, shared bound-resource helpers, relevant compendium `_source/` entries and beta guidance. Consult [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and relevant [document Hooks](https://foundryvtt.com/api/v14/modules/hookEvents.html). `npm run pack-all` and a lifecycle restart are required after compendium source changes.

## Testing Impact

Unit-test AsP and KaP, grouped effects and exactly-once release, failure/rollback, ordinary cast costs, insufficient capacity, multiple independent applications, absent caster and duplicate cleanup. Extend E2E-049 and E2E-058 through casting and removal, include Waffenweihe and GM/player ownership boundaries with precise resource snapshots and teardown. Existing creature-binding tests are regression evidence and must remain effective.

## Proposal Self-Review

**PASS_WITH_NOTES** — The scope covers explicit persistent Item enchantments, not all permanent effects or unimplemented optional spell forms. Normal energy costs and bound maximum are separate; three supplied examples cover both resources. APIs are linked and must be verified against v14 before implementation. Unit and cross-client E2E impact is listed. Existing effects without provenance are not retroactively debited or released; document the manual transition and rollback. UI ordering: show the optional binding in the item-enchantment configuration and its application summary before the effect is used, preserving existing controls. Unsupported Actor types and release permissions need an explicit safe result during design and testing.
