## ADDED Requirements

### Requirement: Zone administration presents concise context and structured warnings

The [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) zone administration window SHALL show its title once, use grammatical `Mitglied`/`Mitglieder` counts, and present malformed-zone warnings as a semantic list. Existing valid-zone actions, GM restrictions and empty state SHALL remain.

#### Scenario: Malformed and valid zones coexist

- **WHEN** the scene contains a malformed zone and a valid zone with one member
- **THEN** the window SHALL show one main title, a warning list entry, `1 Mitglied` and working actions for the valid zone

#### Scenario: Multiple members are summarized

- **WHEN** a valid zone has two or more members
- **THEN** its summary SHALL use `Mitglieder` rather than `Mitglied(er)`
