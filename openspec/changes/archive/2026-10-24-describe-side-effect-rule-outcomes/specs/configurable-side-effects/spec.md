## ADDED Requirements

### Requirement: GM sees the rule outcome of each side-effect behavior

The GM-facing side-effect definition editor, presented through [DialogV2.input](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), and the General-settings list rendered by [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) SHALL label the `behaviorKind` field **Regelwirkung** and display the consequence of each of the six implemented kinds rather than repeating the default side-effect name. The option values and persisted definition shape SHALL remain unchanged.

#### Scenario: Six implemented outcomes are distinguishable

- **WHEN** a GM opens the Regelwirkung selection for a new or existing side-effect definition
- **THEN** the six choices SHALL describe, respectively, one Wunde after four owner initiative phases, one point of Erschöpfung, a two-phase Handlungsunfähig marker, a four-phase Gefesselt marker, the Sehr schlechte Position (Liegend) condition, and four Schritt of table-managed displacement
- **AND** marker-only or manual displacement limits SHALL be visible in the relevant descriptions
- **AND** the descriptions SHALL NOT claim a fixed check attribute or difficulty

#### Scenario: Custom name is separate from selected outcome

- **WHEN** a GM gives a new side effect a custom Anzeigename and selects the visible delayed-Wunde outcome
- **THEN** the editor SHALL submit the existing technical `nachbrennen` behavior kind through `DialogV2.input`
- **AND** the settings list SHALL show the custom Anzeigename beside the delayed-Wunde Regelwirkung
- **AND** saving and reopening SHALL retain the custom name and the same technical `behaviorKind` value through [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html)

#### Scenario: Consequences remain readable in the settings list

- **WHEN** the six default definitions appear in the General-settings list at the standard dialog width
- **THEN** the Regelwirkung column SHALL show their consequence descriptions without clipping them or obscuring Key, Prüfattribut, or edit/delete actions
- **AND** the column order SHALL remain Anzeigename, Regelwirkung, Prüfattribut, Key, Aktionen
