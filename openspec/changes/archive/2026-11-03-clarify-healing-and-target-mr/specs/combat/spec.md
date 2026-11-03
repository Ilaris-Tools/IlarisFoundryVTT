## ADDED Requirements

### Requirement: Healing chat names the affected health pool

After a healing [Actor.update](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#update), the resulting [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) SHALL name the pool resolved from the damage-type behavior. Threshold-mode wound healing SHALL say “Wunde” or “Wunden”; exhaustion healing SHALL say “Erschöpfung.” LEP-mode healing SHALL report restored LEP without claiming to remove wound thresholds.

#### Scenario: Wound healing

- **WHEN** a wound-healing type removes two wound thresholds
- **THEN** the message SHALL say that two Wunden were healed.

#### Scenario: Exhaustion healing

- **WHEN** an exhaustion-healing type reduces Erschöpfung
- **THEN** the message SHALL identify Erschöpfung, not generic Einschränkungen or Wunden.
