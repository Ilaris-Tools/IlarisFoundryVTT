## Purpose

Persistent and timed enchantments on selected existing weapons.

## Requirements

### Requirement: Spells can enchant selected existing weapons

An enchantment SHALL persist provenance, duration/persistence, magic classification, and configured combat metadata on the selected weapon. New [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) enchantments SHALL use Item-owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) documents, with an Item-only prepared damage-type change and separately scoped Actor-facing modifiers where applicable. Existing `flags.ilaris.weaponEnchantments` entries SHALL remain readable and releasable until their normal expiry or release. The selected weapon's prepared damage type, including a compatible legacy `magisch` flag when no stronger override exists, SHALL be used by melee and ranged attack damage routing.

#### Scenario: Bannschwert enchants one weapon

- **WHEN** Bannschwert succeeds for a selected weapon
- **THEN** that weapon SHALL deal `MAGISCH` damage and gain +2 for banning summoned entities with that weapon
- **AND** no other owned weapon SHALL gain the damage type or banishment bonus from that application

#### Scenario: Ordinary attack with enchanted weapon

- **WHEN** the selected Bannschwert weapon makes an ordinary melee or ranged attack
- **THEN** the attack SHALL route damage as `MAGISCH` and SHALL not receive the banishment +2

#### Scenario: Legacy enchantment remains usable

- **WHEN** a previously stored `flags.ilaris.weaponEnchantments` entry marks a weapon `magisch`
- **THEN** its weapon-specific magic classification and banishment metadata SHALL still be honored until that entry expires or is released, without creating a duplicate new effect

#### Scenario: Unenchanted weapon retains its default

- **WHEN** a weapon has neither a magic Item effect nor a legacy magic enchantment
- **THEN** its prepared damage type SHALL be `PROFAN`

### Requirement: Weapon sheet unifies active enchantment presentation

Melee and ranged [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) weapon sheets SHALL display one `Aktive Verzauberungen` section containing readable legacy enchantments and Item-owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) enchantments without losing either source or its existing actions.

#### Scenario: Weapon has both enchantment formats

- **WHEN** an editable weapon has a legacy enchantment and an Item-owned effect
- **THEN** exactly one section heading SHALL appear and both entries SHALL be visible and actionable as before

### Requirement: Enchanted weapon displays its effective state

The weapon [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet SHALL show the effective damage type and the originating [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) or spell while an enchantment is active, without obscuring the stored base value.

Each visible enchantment SHALL expose a concise German tooltip that explains the supported changes actually applied by that enchantment. A Bannschwert tooltip SHALL say that the weapon's damage type becomes magical. Unknown changes SHALL be identified as such rather than described inaccurately.

#### Scenario: Bannschwert applied and released

- **WHEN** Bannschwert changes a weapon to MAGISCH
- **THEN** its sheet shows MAGISCH and Bannschwert as the active source, the enchantment tooltip explains the magical damage type, and after release the effective display returns to the base type
