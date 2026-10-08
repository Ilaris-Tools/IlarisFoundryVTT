## Context

Pre-Effects currently create Actor Active Effects, summon Items, and store selected-weapon enchantments in `flags.ilaris.weaponEnchantments`. _Bannschwert_ already offers an explicit owned-weapon choice and a weapon-scoped +2 banishment bonus, but melee and ranged damage dialogs start from `PROFAN` rather than the weapon's magic classification. _Adamantium Erzstruktur_ has no Pre-Effect. A Foundry v14 probe confirmed that an Active Effect with `transfer: false` on an Actor-owned Item targets that Item and applying its change modifies prepared `system.rs` while leaving source data intact. Ilaris's normal Item preparation did not apply that effect, so materialization alone is insufficient.

## Goals / Non-Goals

**Goals:**

- Let a reviewed Pre-Effect select an existing Actor-owned Item and create one or more Active Effects owned by that Item, with provenance and a defined release/expiry lifecycle.
- Apply ordinary numeric and override changes to only that Item's prepared values, recomputing from source without drift.
- Preserve exact-weapon context for semantic roll modifiers transferred to an Actor; route weapon damage through a prepared type that can be overridden by an Item effect.
- Prove the generic Item operation with _Bannschwert_, _Adamantium Erzstruktur_, and a negative numeric test fixture.

**Non-Goals:**

- Automatically model the staged physical damage of _Eisenrost und Patina_ or infer missing target data.
- Apply effects to world or compendium Items, or to another Actor's equipment through the caster's inventory selector.
- Turn every spell modifier into an Item effect, or replace normal Actor-target effects.

## Decisions

### Item selection and effect ownership

The Pre-Effect author declares an Item target category and Item-only changes or transferred semantic modifiers. The cast flow presents eligible Items from the chosen recipient Actor, sorted by name, then validates the submitted Item ID against that Actor's current embedded Items before creating effects. A missing, wrong-type, or foreign Item aborts the operation with a German message; no fallback target is used. The selector reuses the existing explicit _Bannschwert_ pattern and does not rely on token proximity. Alternative considered: attach all changes to the Actor and use a synthetic `items.<id>` path. That would make target ownership, source isolation, and Item-specific expiry ambiguous.

Each application carries a generated application ID, spell/source UUID and name, caster and target UUIDs, Pre-Effect index, target Item ID, and duration/persistence metadata. Create embedded `ActiveEffect` documents through `Item.createEmbeddedDocuments`; remove them through `Item.deleteEmbeddedDocuments`. A persistent ritual effect remains until explicit release; owner-turn effects use the existing timing mechanism extended to Item-owned effects. Distinct applications retain distinct IDs. Under the configured Foundry replacement mode, replacement is scoped to the same source spell **and** selected Item; under Ilaris stacking mode, the existing strongest-effect semantics for supernatural semantic modifiers remain in force. Alternative considered: continue writing custom Item flags for all new casts. That would duplicate Foundry's effect ownership and change modes.

### Non-transferred Item changes and preparation

Keep Item-only changes on an Item Active Effect with `transfer: false`. Apply active, enabled changes after Actor base preparation and before dependent weapon/armor computations consume them. Use Foundry's documented `ActiveEffect.applyChange(targetDoc, change, { modifyTarget: true })` and change modes, including `ADD`, `MULTIPLY`, and `OVERRIDE`, rather than a parallel formula evaluator. Foundry v14's Item API does not expose an `Item.prepareData` override point, so Ilaris's Actor preparation boundary owns this call for embedded Items. Re-preparing an Actor begins from source-backed Item models and reapplies each effect once; disabling/deleting an effect restores the original prepared value without writing a modified `system.*` field to the database. Reject unsupported paths and nonnumeric operands for numeric operations instead of silently coercing them. Alternative considered: writing the buffed value to Item source on cast and restoring it on release. That would drift when the Item changes while the spell is active.

### Transferred semantic modifiers

An Item effect may opt into `transfer: true` only for explicitly Actor-facing modifiers. Its Ilaris modifier includes source Item identity and a selector that matches the Item used by the roll. The resolver checks that identity together with the banishment-against-summoned context; a roll with another weapon or an ordinary attack receives no +2. The transferred effect must not also apply Item-only `system.*` changes to the Actor; materialize separate linked effects when both surfaces are needed. Alternative considered: trusting transfer alone to scope a bonus. Transfer exposes it to the Actor but does not identify which equipped weapon caused the roll.

### Weapon damage type and compatibility

Add `system.schadenstyp` to both weapon data models/defaults with `PROFAN` as the default. The melee and ranged attack flows read the selected weapon's prepared value and pass it into the existing damage routing. _Bannschwert_ uses an Item-only `OVERRIDE` to set `MAGISCH` plus a linked, weapon-scoped semantic banishment modifier. Existing enchantments in `flags.ilaris.weaponEnchantments` remain readable and releasable. While a legacy `magisch` flag remains active, the damage flow resolves it to `MAGISCH` if no stronger explicit prepared damage-type override exists; legacy +2 stays weapon scoped and must not be counted again through the new effect path. New casts do not add legacy flag entries. Alternative considered: continuing to treat `magisch` as display-only; this leaves the combat type wrong.

### Adamantium profile

The target is one eligible owned physical Item with `gewicht <= 16` before selected range/weight modifications. Apply hardness as `MULTIPLY 2` on the existing numeric `system.haerte`. A weapon gets +2 damage, plus +1 per Mächtige-Magie stage; armor gets +1 `system.rs`, plus +1 per two stages. Weapon `system.tp` is a formula string, so author its additive damage through a numeric prepared weapon-damage component consumed when `system.schaden` is calculated, not a numeric `ADD` on the string. The reviewed optional spell modifications are handled only where the existing cast inputs can represent them; otherwise the source profile and player-facing text must state the automation boundary. Alternative considered: append text directly to `system.tp`; that would depend on formula formatting and corrupt source-like data.

## API Surface

- Classes used: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) embedded Active Effect methods and preparation, [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) transfer/change application, [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) owned Item collection and applicable effects, and [TypeDataModel](https://foundryvtt.com/api/v14/classes/foundry.abstract.TypeDataModel.html) weapon schema/preparation.
- Hooks: no new Foundry Hook listener or trigger. Reuse the existing combat-turn integration and verify its v14 event signature before extending Item expiry.
- Utilities: verify and use `foundry.utils.deepClone`, `foundry.utils.getProperty`, `foundry.utils.setProperty`, and `foundry.utils.randomID` where appropriate. Check the [community API wiki](https://foundryvtt.wiki/en/development/api) for established Item-effect preparation and utility patterns before implementation.

## UI Acceptance Contract

The existing supernatural cast dialog (`scripts/combat/templates/dialogs/uebernatuerlich.hbs`) owns the Item selector. Place a `Gegenstand verzaubern` section immediately after `armedInputs` and before the creature summon selectors and `Zaubermodifikationen`. For each Item-target Pre-Effect, show a labeled `Gegenstand:` select with eligible owned Items sorted by displayed German name. _Bannschwert_ retains the `Waffe verzaubern` heading and `Waffe:` label in that position. If there are no eligible Items, show a German warning in the section and prevent a cast from silently selecting another Item. The existing roll, Schips, armed inputs, summon controls, and spell modifications remain in their present order. Reopen and rerender keep the selected ID only while it remains eligible. On the selected weapon or armor Item sheet, list each application once and expose `Bindung lösen` for owner-authorized release; legacy weapon entries remain separately releasable. No CSS or theme-sensitive visual change is intended; inspect one theme for clipping and duplicate controls.

## Testing Strategy

- Unit: resolver and Item ID validation; Active Effect materialization, ownership, provenance, transfer separation, stacking, expiry/release; `ADD` positive/negative, `MULTIPLY`, `OVERRIDE`; idempotent preparation and unchanged source; weapon-specific banishment; default/magic damage types; Adamantium's type-specific scaling and formula damage component.
- E2E: cast and release _Bannschwert_ on one owned weapon; inspect Item effects and confirm an ordinary attack resolves as `MAGISCH` while the +2 applies only to that weapon's explicit banishment action. Cast _Adamantium_ on a weapon and armor, observe the prepared values and their restoration after expiry or release. Recheck existing damage-type and damage-routing scenarios.
- Before E2E, use the Foundry lifecycle helper for `PackAndRestart` after `_source/` edits and `Status`; run the affected E2E in the dedicated world. Run `npm install` before build/test, then `npm test` and `npm run lint`.

## Risks / Trade-offs

- [Item Active Effects do not currently run in normal preparation] → Add a single documented preparation point and verify no double application when the Actor is prepared repeatedly.
- [Foundry transfer can expose Item effects to all Actor rolls] → Split Item-only and transferred payloads and require source Item identity plus roll situation matching.
- [Multiple magic sources can compete on damage type] → Define `OVERRIDE` priority and legacy fallback explicitly, then test ordinary, enchanted, and overlapping cases.
- [Some Adamantium options need unsupported Item data or cast inputs] → State the boundary in source/UI and keep those choices manual until their data model exists.

## Migration Plan

New weapon schema defaults make existing weapons `PROFAN` without rewriting their sources. Existing enchantment flags remain readable, expire/release through the old handler, and contribute magic damage while present; only new _Bannschwert_ casts create Item effects. No bulk data migration is required. Rollback retains legacy flags and the original Item source values; remove the new Item effects and restore the previous source spell profiles and damage routing if needed. Repacking the edited spell `_source/` data is part of deployment.

## Implementation Findings

- Foundry v14 prepares embedded Items from source during Actor preparation. Ilaris applies non-transferred changes once after `super.prepareData()` and before its derived equipment calculations. Unit and live Foundry checks confirm repeat preparation does not accumulate changes or alter Item source data.
- Existing cast inputs do not encode the optional _Adamantium_ choices needed for automatic Item changes. The source spell text limits automation to hardness, weapon damage, and armor RS on owned weapons and armor up to 16 Stein; the other choices remain a documented Spielleiter decision.
