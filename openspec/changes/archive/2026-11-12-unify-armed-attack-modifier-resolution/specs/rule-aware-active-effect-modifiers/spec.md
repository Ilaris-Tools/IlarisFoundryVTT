## ADDED Requirements

### Requirement: Armed snapshots participate in attack modifier stacking

An eligible armed attack snapshot SHALL be adapted as an ephemeral semantic AT candidate in the existing Ilaris modifier resolver. Its candidate SHALL retain its effect source identity and source name and SHALL be evaluated in a context that includes the attack type (`melee` or `ranged`) and available attack skill/talent. In Ilaris mode, armed supernatural candidates SHALL compete under the existing strongest positive and strongest negative policy; ordinary candidates SHALL remain additive. In Foundry mode, all matching candidates SHALL follow the configured additive behavior. The selected/suppressed ledger SHALL report armed source and status. Suppression SHALL be transient and component-local: it SHALL NOT mutate, disable, or persist suppression on the source ActiveEffect, and SHALL NOT alter the armed charge or damage lifecycle.

#### Scenario: Strongest positive and negative armed candidates are selected

- **WHEN** multiple armed supernatural AT candidates of positive and negative values match one attack in Ilaris mode
- **THEN** the strongest positive and strongest negative candidates SHALL be selected according to the existing policy
- **AND** other matching candidates SHALL be reported as suppressed in the ledger

#### Scenario: Ordinary armed AT adds alongside supernatural AT

- **WHEN** an ordinary armed AT candidate and a supernatural AT candidate match one attack in Ilaris mode
- **THEN** the ordinary candidate SHALL remain selected additively
- **AND** only the supernatural candidate SHALL participate in strongest-effect selection

#### Scenario: Foundry mode adds armed candidates

- **WHEN** multiple armed AT candidates match an attack in Foundry stacking mode
- **THEN** all matching candidates SHALL be selected additively
- **AND** the resolver SHALL report each source once in its ledger

#### Scenario: Attack type context reaches candidate matching

- **WHEN** melee or ranged dialog resolves an armed snapshot
- **THEN** the resolver SHALL receive the corresponding attack type in its context
- **AND** a candidate SHALL not match a different attack type

#### Scenario: Suppression is not persisted

- **WHEN** an armed AT candidate is suppressed for one attack
- **THEN** suppression SHALL be represented only in that attack's resolver result
- **AND** the source ActiveEffect's enabled state and stored data SHALL remain unchanged
