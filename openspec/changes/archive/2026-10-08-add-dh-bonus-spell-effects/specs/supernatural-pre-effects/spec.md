## ADDED Requirements

### Requirement: Semantic DH\* multipliers affect the prepared value

A non-instant pre-effect SHALL support a prepare-phase semantic `dh` multiplier on an [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html). The multiplier SHALL apply after the Actor's normal DH\* calculation, including armor burden for Helden, and SHALL follow existing [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) suppression, expiry, and Ilaris/Foundry supernatural-stacking rules. It SHALL NOT multiply KO, WS, or unrelated derived values.

#### Scenario: Armor burden precedes the bonus

- **WHEN** a Held has a pre-bonus DH* of 3 after armor burden and receives a factor-2 DH* effect
- **THEN** the prepared DH\* SHALL be 6
- **AND** the Actor's KO and WS SHALL remain unchanged by this multiplier

#### Scenario: Active effects determine the factor

- **WHEN** a DH\* effect is disabled, suppressed, expired, or removed
- **THEN** its factor SHALL cease to affect prepared DH\*
- **AND** competing active supernatural factors SHALL use the existing configured stacking mode

### Requirement: Pre-effects materialize stepped multiplicative amplification

An authorable [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) pre-effect SHALL support a positive base factor and a positive factor increment per configured number of Mächtige-Magie-QS, with an optional maximum factor. The processor SHALL materialize one finite positive factor in the created [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), and the stacking comparison SHALL use that applied factor. Existing exponential `maechtigFactor` and additive `maechtigBonus` behavior SHALL remain unchanged for other pre-effects. The editor SHALL expose and preserve the stepped fields.

#### Scenario: Two QS steps raise the factor

- **WHEN** a multiplier starts at 2, gains 1 per two QS, is capped at 4, and is cast with 0, 1, 2, 3, 4, or more QS
- **THEN** its materialized factors SHALL respectively be 2, 2, 3, 3, 4, or 4

#### Scenario: Authoring roundtrip keeps the rule

- **WHEN** a GM saves and reopens a pre-effect with DH\* target and stepped amplification
- **THEN** target, increment, QS step and maximum SHALL remain editable with the same values
