## MODIFIED Requirements

### Requirement: Structured forms are selected independently of maneuvers

The [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) supernatural dialog SHALL render structured forms in a dedicated Zaubermodifikationen section. Ungrouped forms SHALL be independently optional; group members SHALL be mutually exclusive; a required group SHALL contain exactly one choice before casting. A required group with a valid configured `defaultFormId` SHALL select that form on a fresh dialog, while a group without a configured default SHALL still require an explicit user choice. A later user selection SHALL override the default. Choices SHALL be dialog-local and SHALL NOT update the source [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html).

#### Scenario: Anti-magic permits one form

- **WHEN** Gegenzauber is selected in an anti-magic form group
- **THEN** Magie unterdruecken, Zauber aufheben, and Wesenheit bannen SHALL not also be selected.

#### Scenario: Configured Attributo form is preselected

- **WHEN** a player opens Attributo and its required attribute group declares MU as default
- **THEN** MU SHALL be selected before the first cast attempt
- **AND** a later selection of KL SHALL replace MU for that dialog.

#### Scenario: Required group without a default still blocks a cast

- **WHEN** a player attempts a required form group with no choice and no valid default
- **THEN** the dialog SHALL show a German validation message and SHALL not roll or spend energy.

#### Scenario: Form has no maneuver identity

- **WHEN** a structured form and ordinary maneuvers are selected together
- **THEN** the form SHALL not affect maneuver count or maneuver-only bonuses.
