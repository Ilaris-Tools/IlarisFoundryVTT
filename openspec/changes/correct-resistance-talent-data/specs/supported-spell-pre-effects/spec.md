## ADDED Requirements

### Requirement: Shipped resistance entries identify skills and talents correctly

Every explicitly enabled avoid test on a supported spell or liturgy [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) SHALL identify a skill in `avoidTest.fertigkeit` and an associated talent in `avoidTest.talent` when the rule names a talent. Fluch des Gewürms and Krabbelnder Schrecken SHALL use Selbstbeherrschung/Willenskraft; Hexengalle and Tlalucs Odem Pestgestank SHALL use Selbstbeherrschung/Zähigkeit. Attribute-only resistance such as Aeolitus SHALL retain its configured attribute. The shared [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) resistance flow SHALL consume these values without spell-specific remapping.

#### Scenario: Fluch des Gewürms resistance

- **WHEN** a target receives Fluch des Gewürms's resistance request from the shipped Item
- **THEN** the request SHALL select Selbstbeherrschung and Willenskraft
- **AND** the appropriate success/failure branch SHALL resolve.

#### Scenario: Zähigkeit resistance

- **WHEN** Hexengalle or Tlalucs Odem Pestgestank requests a resistance check
- **THEN** the check SHALL select Selbstbeherrschung and Zähigkeit.

#### Scenario: Attribute-only resistance remains unchanged

- **WHEN** Aeolitus requests its configured resistance
- **THEN** the check SHALL use KK without requiring a skill or talent.
