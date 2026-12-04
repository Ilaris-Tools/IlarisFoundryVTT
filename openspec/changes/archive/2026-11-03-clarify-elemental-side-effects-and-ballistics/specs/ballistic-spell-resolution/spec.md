## ADDED Requirements

### Requirement: Ballistic spell configuration is visible

The supernatural [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) sheet SHALL visibly state whether a spell is ballistic and show its configured defense profile. The cast dialog SHALL identify the ballistic defense flow before rolling.

#### Scenario: Ignifaxius source

- **WHEN** a player opens Ignifaxius
- **THEN** the sheet explicitly identifies it as ballistic and the cast dialog explains the target's defense opportunity
