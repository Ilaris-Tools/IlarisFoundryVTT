## Purpose

Selection, materialization, preparation, provenance, and lifecycle of Active Effects on existing Actor-owned Items.

## Requirements

### Requirement: A Pre-Effect can target one existing owned Item

A reviewed Item-target Pre-Effect SHALL select an eligible [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) embedded in the designated [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), validate its ID and type at application time, and create the configured [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) document on that Item. It SHALL not apply to an unselected, foreign, missing, or ineligible Item. The selection UI SHALL display eligible Items in German-facing names and stable name order.

#### Scenario: One owned armor is selected

- **WHEN** a successful Item-target cast selects one eligible armor owned by the recipient Actor
- **THEN** the resulting Active Effect SHALL be embedded in that armor and no other Item SHALL receive it

#### Scenario: Submitted Item no longer belongs to the Actor

- **WHEN** the submitted Item ID is missing, has an ineligible type, or belongs to another Actor
- **THEN** the operation SHALL fail with a German-facing explanation and SHALL create no Item effect

### Requirement: Item-only effects change prepared values without changing source values

An Item-only Active Effect SHALL use `transfer: false` and the documented [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) change behavior during [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) preparation. Supported numeric fields SHALL accept positive and negative `ADD` values and `MULTIPLY`; typed fields SHALL accept valid `OVERRIDE` values. Preparation SHALL recompute from Item source data and apply each active effect once. Invalid paths or operands SHALL fail visibly rather than silently changing another field.

#### Scenario: Armor RS receives a numeric buff

- **WHEN** an armor with source `system.rs: 1` has an Item-only `ADD 2` effect
- **THEN** its prepared `system.rs` SHALL be 3 while its source `system.rs` remains 1

#### Scenario: Numeric Item debuff

- **WHEN** the same armor has an Item-only `ADD -1` effect instead
- **THEN** its prepared `system.rs` SHALL be 0 while its source `system.rs` remains 1

#### Scenario: Repeated preparation and effect removal

- **WHEN** the Actor and Item are prepared repeatedly and the effect is subsequently removed
- **THEN** the effect SHALL not accumulate across preparations and the prepared value SHALL return to its source-derived value

### Requirement: Item effects retain provenance and independent lifecycles

Each Item-target application SHALL retain its application ID, source spell, caster, recipient, selected Item, and Pre-Effect index. Persistent effects SHALL remain until explicit release. Timed effects SHALL expire using the established owner-turn semantics, and removing one application SHALL not remove a distinct application on the same or another Item. Replacement under the configured Foundry stacking mode SHALL be limited to the same source spell on the same selected Item.

#### Scenario: Two independent applications

- **WHEN** the same Item has two distinct application IDs and one is released
- **THEN** only the selected application's effects SHALL be deleted and the other SHALL remain active

#### Scenario: Owner-turn expiry

- **WHEN** a timed Item effect completes its configured eligible owner turns
- **THEN** that Item effect SHALL expire and its prepared changes SHALL cease

### Requirement: Transferred Item effects are explicitly scoped to their source Item

If an Item [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) with `transfer: true` carries an Actor-facing Ilaris semantic modifier, a modifier tied to equipment SHALL match the source Item ID and the configured roll situation before it affects an [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) roll. An Item-only `system.*` change SHALL not transfer to the Actor.

#### Scenario: Source weapon matches the roll

- **WHEN** an Actor uses the enchanted weapon for the configured roll situation
- **THEN** the transferred modifier SHALL be eligible for that roll

#### Scenario: Another weapon is used

- **WHEN** the Actor uses a different weapon or makes a roll outside the configured situation
- **THEN** the transferred modifier SHALL not apply

### Requirement: Concentrated Item-target Pre-Effects join the caster's concentration lifecycle

When a successful Item-target Pre-Effect requires concentration, its [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html)-owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) SHALL carry the same caster UUID and application ID as the rest of that cast. Removing this effect by concentration interruption SHALL leave the existing Item and independent Item effects intact. This requirement extends the `item-target-pre-effects` capability introduced by `add-item-target-pre-effects`, which MUST be synced before this delta is archived.

#### Scenario: Concentrated Item buff ends

- **WHEN** a caster's concentrated Item-target buff is interrupted
- **THEN** its embedded ActiveEffect SHALL be removed from the selected Item
- **AND** the Item SHALL remain owned by its [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) with source data unchanged

#### Scenario: Non-concentrated Item buff persists

- **WHEN** another Item-target application on the same Item does not require concentration
- **THEN** interrupting the concentrated application SHALL NOT remove the non-concentrated effect

### Requirement: Item-target payload is visible and editable

The spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet SHALL display every enabled Item target, supported Item type, change path, operation and value in its Pre-Effect card. It SHALL offer configured damage types when editing `system.schadenstyp` and SHALL summarize Item-only payloads as actual effects.

#### Scenario: Bannschwert editor

- **WHEN** the GM opens system Bannschwert's Pre-Effect
- **THEN** the editor shows that the selected weapon's damage type is overridden to MAGISCH and does not say “Noch keine Wirkung”
