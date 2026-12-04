## Purpose

One-time in-world communication for major releases, linking to existing Ilaris tutorials.

## Requirements

### Requirement: Major release tutorial chat announcement

The system SHALL allow the active GM to publish one persistent `ChatMessage` announcement for each Foundry-major release, containing links to the existing maintained tutorials and the full changelog link. The message SHALL be created with the Foundry `ChatMessage` document API: https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html.

#### Scenario: Fresh major release posts announcement

- **WHEN** a world starts with a major release that differs from `lastAnnouncedMajorRelease` and a GM is active
- **THEN** the system SHALL create one `ChatMessage` containing the German release summary, tutorial links, and changelog link

#### Scenario: Announcement state is persisted after success

- **WHEN** `ChatMessage.create` resolves successfully
- **THEN** the system SHALL persist the current major release in `lastAnnouncedMajorRelease`

#### Scenario: Announcement is not duplicated

- **WHEN** the current major release equals `lastAnnouncedMajorRelease`
- **THEN** the system SHALL not create another `ChatMessage`

#### Scenario: Non-GM does not publish

- **WHEN** a world starts without an active GM user
- **THEN** the system SHALL not create a major-release announcement or update `lastAnnouncedMajorRelease`

#### Scenario: Failed creation remains retryable

- **WHEN** `ChatMessage.create` rejects
- **THEN** the system SHALL report the error and SHALL NOT mark the major release as announced

### Requirement: Major release tutorial links

Each major-release announcement SHALL include at least one existing maintained tutorial target and a link to the complete changelog. The release configuration SHALL reference existing tutorial labels and URLs; it SHALL NOT require tutorial prose to be copied into the changelog.

#### Scenario: Tutorial links are rendered

- **WHEN** a release declares tutorial links
- **THEN** the generated chat content SHALL render each label as a link and include the complete changelog link

#### Scenario: Missing tutorial link blocks release generation

- **WHEN** a major release has no reference to an existing tutorial target
- **THEN** the changelog/release generator SHALL fail validation with an actionable error

### Requirement: Major release tutorial links open the import guides

The v14.0 tutorial references in the generated metadata and default announcement SHALL identify the bundled character and house-rule import [JournalEntry documents](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) using valid Foundry v14 IDs. Their [JournalEntryPage documents](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntryPage.html) SHALL retain their instructional content. The [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) SHALL allow Foundry to resolve the native journal references for viewers.

#### Scenario: A player opens both import tutorials

- **WHEN** a player with journal access opens either tutorial link in the v14 major-release chat announcement
- **THEN** the corresponding packed import journal SHALL open with its overview visible

### Requirement: The beta journal is announced once per world from v14.2

At Ilaris v14.2 or later, the designated active GM from [Users.activeGM](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.Users.html#activeGM) SHALL publish one public [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) with the native [TextEditor](https://foundryvtt.com/api/v14/classes/foundry.applications.ux.TextEditor.html) link to the bundled [JournalEntry](https://foundryvtt.com/api/v14/classes/foundry.documents.JournalEntry.html) when that announcement has not yet been delivered in the world. The system SHALL store its delivery in a separate world-scoped [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html) entry, after confirming creation or detecting the existing flagged post. The journal announcement SHALL be independent of per-client dialog acknowledgement and major-release publication.

#### Scenario: A world skips v14.2

- **WHEN** an unannounced world upgrades directly from v14.1 to v14.3 and the active GM starts the world
- **THEN** the beta journal SHALL be posted once with a link a player with journal access can open

#### Scenario: A world updates directly to v14.2

- **WHEN** an unannounced world reaches v14.2 and the active GM starts the world
- **THEN** the beta journal SHALL be posted independently of whether either user acknowledges the upgrade dialog

#### Scenario: Publication is deduplicated and retryable

- **WHEN** the world starts again, including after a later update
- **THEN** an already recorded announcement SHALL NOT be reposted
- **AND** neither a player nor a second GM client SHALL publish another copy
- **AND** a failed message creation SHALL remain retryable and an existing flagged post SHALL be reused if only delivery bookkeeping failed
