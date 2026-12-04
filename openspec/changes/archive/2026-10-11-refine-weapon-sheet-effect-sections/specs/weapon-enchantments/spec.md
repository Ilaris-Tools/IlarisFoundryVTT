## ADDED Requirements

### Requirement: Weapon sheet unifies active enchantment presentation

Melee and ranged [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html) weapon sheets SHALL display one `Aktive Verzauberungen` section containing readable legacy enchantments and Item-owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) enchantments without losing either source or its existing actions.

#### Scenario: Weapon has both enchantment formats

- **WHEN** an editable weapon has a legacy enchantment and an Item-owned effect
- **THEN** exactly one section heading SHALL appear and both entries SHALL be visible and actionable as before
