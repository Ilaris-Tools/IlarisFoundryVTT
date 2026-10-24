## ADDED Requirements

### Requirement: Profane skill dialog offers associated talents regardless of ownership

For a profane skill check, `FertigkeitDialog` SHALL display every matching `talent` from the selected talent [CompendiumCollection](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) indexes whose `system.fertigkeit` matches the tested skill, together with matching talent [Items](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) owned by the [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). Each named choice SHALL visibly distinguish `erworben` from `nicht erworben`. The dialog SHALL retain an explicit check without a talent and SHALL NOT grant Item ownership when an unpurchased talent is selected.

#### Scenario: Actor has no purchased talent

- **WHEN** the configured talent pack contains Zähigkeit for Selbstbeherrschung and the Actor owns no Zähigkeit Item
- **THEN** a Selbstbeherrschung check SHALL offer `Zähigkeit · nicht erworben`
- **AND** selecting it SHALL use the skill's PW, pass `Zähigkeit` as the talent context for matching effects, and show that choice in the roll result

#### Scenario: Actor has purchased talent

- **WHEN** the Actor owns Zähigkeit and opens a Selbstbeherrschung check
- **THEN** the dialog SHALL offer `Zähigkeit · erworben`
- **AND** selecting it SHALL use PW(T) and pass `Zähigkeit` as the talent context

#### Scenario: Explicit check without talent

- **WHEN** the player chooses `Fertigkeitsprobe ohne Talent`
- **THEN** the check SHALL use PW and an empty talent context, so a talent-only effect SHALL NOT apply

#### Scenario: Configured pack unavailable

- **WHEN** a selected talent pack cannot be loaded
- **THEN** the dialog SHALL retain matching owned talents and the check without talent
- **AND** the system SHALL provide a diagnostic for the missing pack rather than presenting its partial option list as complete
