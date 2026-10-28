## ADDED Requirements

### Requirement: Item-target payload is visible and editable

The spell [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet SHALL display every enabled Item target, supported Item type, change path, operation and value in its Pre-Effect card. It SHALL offer configured damage types when editing `system.schadenstyp` and SHALL summarize Item-only payloads as actual effects.

#### Scenario: Bannschwert editor

- **WHEN** the GM opens system Bannschwert's Pre-Effect
- **THEN** the editor shows that the selected weapon's damage type is overridden to MAGISCH and does not say “Noch keine Wirkung”
