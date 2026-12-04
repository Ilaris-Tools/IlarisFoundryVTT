## MODIFIED Requirements

### Requirement: Armed source Items are configured declaratively

Falkenauge Meisterschuss SHALL arm one ranged attack of its selected person with +4 AT and +2 additional AT per purchased Mächtige Magie QS, and consume on that person's next matching attack. Neun Streiche in einem SHALL collect `Bisherige Treffer auf Ziel` (`0..8`) manually at cast time, add one W6 per stored hit only when its next matching attack hits, add +2 AT per purchased Mächtige Liturgie QS, and consume its one charge on that attack. Both shall use the existing [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) pre-effect and [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) owned [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html) path.

#### Scenario: Falkenauge applies to selected person and ranged attack

- **WHEN** Falkenauge is cast with one purchased Mächtige QS on a selected other Actor
- **THEN** that Actor SHALL receive a one-charge effect granting +6 AT to its next ranged attack
- **AND** a melee attack SHALL leave that charge untouched

#### Scenario: Falkenauge charge is spent on a miss

- **WHEN** the selected Actor makes the next ranged attack and misses
- **THEN** its one-charge effect SHALL disappear after that attack

#### Scenario: Neun Streiche uses manual bounded prior hits

- **WHEN** Neun Streiche is cast with a manually entered prior-hit count above eight and one purchased Mächtige QS
- **THEN** its next matching attack SHALL receive +2 AT and at most 8W6 additional damage on a confirmed hit
- **AND** the one-charge effect SHALL disappear after that attack, including on a miss without extra damage

#### Scenario: Mächtige Liturgie supplies purchased QS

- **WHEN** the Mächtige Liturgie maneuver is selected with a numeric input of one during a cast
- **THEN** the shared cast pipeline SHALL supply one Mächtige QS to Neun Streiche's pre-effect
- **AND** the maneuver's existing -4 attack contribution SHALL still apply
