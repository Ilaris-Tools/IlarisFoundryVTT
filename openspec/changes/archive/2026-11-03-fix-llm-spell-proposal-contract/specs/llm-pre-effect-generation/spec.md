## ADDED Requirements

### Requirement: Generator prompt and validator agree on optional resistance

The generator SHALL omit `avoidTest` when spell rules contain no independent resistance test, and SHALL accept only enabled, valid resistance objects when one is proposed. Prompt examples SHALL pass the production validator. The generator SHALL account for configured damage-type side effects and existing ballistic metadata without fabricating unsupported writable fields. The [Foundry Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL remain unchanged after rejection.

#### Scenario: Ignifaxius proposal

- **WHEN** a GM generates from Ignifaxius rules with Feuer and Nachbrennen
- **THEN** the proposal has no independent `avoidTest` and is not rejected merely because resistance is absent

#### Scenario: Invalid generated object

- **WHEN** the model returns `avoidTest.enabled: false`
- **THEN** the response is rejected safely and the Item remains unchanged

### Requirement: Whole-spell generation has a whole-spell entry point

The generator action SHALL appear after standard supernatural Item settings and before the Automation section in the [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html), with a label that identifies its whole-spell scope.

#### Scenario: GM opens a spell

- **WHEN** the GM views a supernatural Item sheet
- **THEN** the generator appears before the Automation section and still opens the review preview
