## ADDED Requirements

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
