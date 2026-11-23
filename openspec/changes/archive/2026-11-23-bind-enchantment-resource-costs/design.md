## Context

Held Actors already track bound energy in `system.abgeleitete.gasp` / `gkap`; their derived maximum accounts for it. The standard casting path currently pays the ordinary cost, but persistent item-target effects do not track a reservation. Bannschwert creates more than one ActiveEffect for the same application. Creature summoning has existing resource-reservation and release logic which should be reused or factored out, rather than copied blindly.

## Goals / Non-Goals

**Goals:** Explicit, editable bound costs for persistent Item enchantments; one reservation per application; exact release; clear unsupported cases; preserve normal cast-cost behavior.

**Non-Goals:** Automatically interpreting every arbitrary cost string, changing non-Item permanent spells, implementing all optional Permanenz forms, or silently migrating already active effects.

## Decisions

1. Add structured `boundResourceCost` to the existing item-target Pre-Effect payload, analogous to creature summoning: enabled, resource (`gasp` / `gkap`) and positive amount. Surface it next to the enchantment configuration and summarize the amount before casting and on the applied weapon effect group. Use the normal compendium sync path for updated Pre-Effects.
2. For a successful supported application, bind on the **caster**, independently of the targeted weapon's Actor. `16 AsP, davon 4 gAsP` normally deducts 16 from current AsP and reserves 4 from the maximum; it does not spend 20. `8 KaP, davon 2 gKaP` follows the corresponding KaP rule. Normal failed-cast costs and existing cost modifications continue separately; failed application creates no orphan reservation. When the application ends, release only the bound amount; do not restore spent energy.
3. Store provenance keyed to the application, covering multiple transferred/non-transferred ActiveEffects as one reservation. Handle the existing release action, replacing an application in each stacking mode, direct effect or target Item deletion, cancellation, duplicate cleanup and failures. Deleting just one component must not accidentally free the cost while a remaining component still represents that application. Use authorized owner or GM handling and avoid lost updates with concurrent casts. If a caster cannot be reached or lacks permission, report a recoverable problem and do not silently erase the information needed for release.
4. Initially support held casters with the existing bound-resource paths; explicitly explain unsupported Actor types. Verify both free maximum capacity and normal current-resource rules. Bound points must come from the caster: Blutmagie and Verbotene Pforten cannot supply gAsP. Implement compatible resource substitution if proven safe, or visibly require manual handling and do not double-charge. Configure Bannschwert, Brazoraghs Hieb and Waffenweihe base enchantments. Existing active effects without reliable binding provenance remain manual, with no automatic retroactive debit or release.

## API Surface

Check v14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), deletion/update Hooks and documented `foundry.utils.*` helpers, and consult the community wiki. Reuse existing item effect application and creature resource lifecycle helpers where practical.

## UI Acceptance Contract

In the existing weapon-enchantment configuration, show the optional bound-resource amount and type near its other application settings. Before use, display the configured amount separately from ordinary cost. On the resulting weapon, display the amount and caster/application provenance in or near the existing enchantment group and `Bindung lösen` action. Preserve existing control order and make unsupported or manual cases understandable in German.

## Testing Strategy

Add tests around real resource state and application provenance, not copies of implementation. Include gAsP and gKaP, ordinary cost versus maximum, per-application grouping, recast/replacement, duplicate cleanup, multiple targets/applications, failure rollback and permissions. Keep existing creature binding tests. In E2E-049 / E2E-058 and a Waffenweihe case, exercise actual casting and releasing with GM/player roles and snapshots of resources, Item effects, ownership and settings; check remaining limitations and restore exact test-owned state. Run pack-all and restart after source-data updates.

## Risks / Trade-offs

An ActiveEffect group can span Item deletion, replacement, synthetic Actors or different owners. Do not claim exactly-once release without explicit provenance, safe concurrent updates and tested authorized execution. A legacy active effect may already have manually accounted energy: automatically backfilling is unsafe. A cast can spend its regular cost before Item application fails; do not conflate that existing rule with undoing an orphan reservation.
