## Purpose

Define reviewable, reusable Held sheet layout previews.

## Requirements

### Requirement: Standalone Held sheet previews

The project SHALL provide a browser-openable HTML gallery for the proposed Held sheet layout. The gallery SHALL work without a running Foundry world. It SHALL use German Ilaris labels and fixture data and demonstrate the proposed hierarchy and interaction cues for play and editing.

#### Scenario: Review the Held sheet

- **WHEN** a reviewer opens the Held preview
- **THEN** the preview SHALL show the full proposed navigation and demonstrate the overview, combat, and casting views, including visible roll or cast controls and effect duration or charges
- **AND** opening an entry's details SHALL have an affordance distinct from rolling or editing it

#### Scenario: Review melee weapon rolls

- **WHEN** a reviewer locates a melee weapon in Übersicht or Kampf
- **THEN** its row SHALL show attack value, defense value, and damage
- **AND** the row SHALL have one shared dice button representing the existing melee dialog for attack, defense, and damage

#### Scenario: Review a hero with seven weapons

- **WHEN** a reviewer opens the demo hero with seven weapons
- **THEN** Kampf SHALL display the two current hand assignments above grouped melee and ranged weapon rows
- **AND** each weapon's expanded details SHALL offer HW and NW toggles with an indicated pressed state
- **AND** equipped weapon rows SHALL show their hand assignments with details closed
- **AND** Übersicht SHALL show only the selected weapons, using one row for a two-handed bow

#### Scenario: Review associated talents without expanding a profane skill

- **WHEN** a reviewer locates a profane skill with its details closed
- **THEN** its associated talents SHALL all be visible in distinct acquired and unacquired groups based on the demo actor
- **AND** the row SHALL show that acquired talents use PW(T) and unacquired talents use PW through the existing skill dialog

### Requirement: Reusable Ilaris sheet styling

The preview SHALL style the sheet with named, sheet-scoped Ilaris component classes. It SHALL keep portable sheet styling separate from preview framing and controls. The preview README SHALL identify the portable stylesheet, the class roles, and the integration points for Foundry classes and theme variables.

#### Scenario: Reuse the sheet styles

- **WHEN** a future implementer inspects the preview sources
- **THEN** the same Ilaris classes SHALL represent shared components across the Held preview views
- **AND** the reusable sheet markup and styles SHALL be identifiable independently of preview chrome and demo controls

### Requirement: Reviewable light and dark themes

The preview SHALL use semantic CSS custom properties with light and dark values for the same sheet markup. Every preview view SHALL be inspectable in both themes at normal and compact widths.

#### Scenario: Switch between light and dark on the same view

- **WHEN** a reviewer switches the theme while viewing a sample sheet
- **THEN** the sample layout and content SHALL stay in place while surfaces, text, borders, and interaction states adapt to the selected theme
- **AND** selection, warnings, and keyboard focus SHALL be distinguishable in either theme without relying on color alone

#### Scenario: Review a compact sheet with dense content

- **WHEN** a reviewer opens the preview at a compact width with long names and several effects
- **THEN** names SHALL be readable without horizontal page scroll
- **AND** the primary actions and effect counters SHALL remain reachable and legible
