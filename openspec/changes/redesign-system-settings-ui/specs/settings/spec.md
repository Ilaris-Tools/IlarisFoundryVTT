## ADDED Requirements

### Requirement: System settings use clear label-control rows and one tab caption source

The [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) settings dialog SHALL place controls beside their labels within a bounded row, avoid inline width styling for LLM controls, and derive each displayed tab caption from one source. It SHALL retain the existing three tabs, with an introductory hint and compact group for the two automation settings, preserving their setting keys and values.

#### Scenario: GM navigates and saves settings

- **WHEN** a GM opens the settings dialog, visits the general and automation controls, changes a value, saves and reopens
- **THEN** each tab SHALL have one consistent caption, each control SHALL remain associated with its label, and the changed setting SHALL persist
