## ADDED Requirements

### Requirement: Settings tabs use available horizontal space

The Automation and General tabs in `IlarisSettingsDialog` SHALL allow labels and descriptions to use the available tab width while retaining visible, aligned controls and responsive narrow layouts.

#### Scenario: Wide settings dialog

- **WHEN** a GM views Automation or General settings in the normal dialog width
- **THEN** each row's descriptive text SHALL use the available content width without a large unused column
- **AND** its control SHALL remain fully visible and aligned

#### Scenario: Narrow settings dialog

- **WHEN** the settings content width is narrow
- **THEN** labels, descriptions, and controls SHALL remain readable without horizontal clipping
