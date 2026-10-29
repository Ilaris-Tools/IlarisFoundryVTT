## ADDED Requirements

### Requirement: Aimed-strike form controls its own attack and hit zone

An [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) spell form SHALL be allowed to contain a validated -4 difficulty and an aimed-hit-zone choice without a Pre-Effect. In the supernatural [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html), those rules SHALL apply only while the form is selected, and the chosen zone SHALL remain associated with the selected [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html)/[TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) target and be visible in the resolved cast/defense summary.

#### Scenario: Selected Gezielter Strahl

- **WHEN** the caster selects Gezielter Strahl and a hit zone
- **THEN** the spell roll SHALL include -4 and the resolved attack SHALL carry that hit zone.

#### Scenario: Form not selected

- **WHEN** the caster leaves Gezielter Strahl unselected
- **THEN** no aimed-strike penalty or zone override SHALL apply.
