## ADDED Requirements

### Requirement: Spell sphere damage messages show the number of dice used

For each spell-sphere damage result, the [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) SHALL identify the spell, the number of dice used after distance reduction and the total dice rolled for the blast. The original damage total SHALL come from those same retained dice. The breakdown SHALL also be present when positive damage causes no wounds. Relevant Foundry v14 integration uses [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html).

#### Scenario: Different distance bands

- **WHEN** one four-die blast applies damage to a near target with four retained dice and a farther target with two
- **THEN** their respective damage messages report 4 of 4 and 2 of 4 dice and the corresponding damage totals

#### Scenario: Reduced damage below the wound threshold

- **WHEN** the blast retains dice but causes no wounds against a target
- **THEN** the same damage message still displays the dice breakdown

#### Scenario: Outside the damage bands

- **WHEN** distance removes every die
- **THEN** no target damage result is produced
