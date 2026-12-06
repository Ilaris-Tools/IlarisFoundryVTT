## ADDED Requirements

### Requirement: Ranged defense remains available without a configured dodge rating

The shared ranged-defense path SHALL let an authorized defender owner or GM enter a valid unmodified Probenwert when no usable configured dodge rating exists. The system SHALL use this value as the roll base, applying normal modifiers once. Unsubmitted or invalid input SHALL leave the request pending and actionable. A valid configured rating including zero SHALL continue through the ordinary roll. Relevant Foundry v14 integration uses [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html), [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html).

#### Scenario: Missing dodge rating

- **WHEN** an authorized owner or GM opens the defense for a creature without a configured rating
- **THEN** the dialog asks for the unmodified Probenwert and a valid entry resolves the defense once

#### Scenario: Cancel and retry

- **WHEN** the player cancels, closes, or submits invalid input
- **THEN** the prompt remains pending and can be reopened or declined

#### Scenario: Configured rating

- **WHEN** a hero or creature has a usable talent, skill or configured attribute
- **THEN** the prepared base value is used and the manual field is absent
