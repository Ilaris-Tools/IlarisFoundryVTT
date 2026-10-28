## ADDED Requirements

### Requirement: Enchanted weapon displays its effective state

The weapon [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet SHALL show the effective damage type and the originating [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) or spell while an enchantment is active, without obscuring the stored base value.

#### Scenario: Bannschwert applied and released

- **WHEN** Bannschwert changes a weapon to MAGISCH
- **THEN** its sheet shows MAGISCH and Bannschwert as the active source; after release, the effective display returns to the base type
