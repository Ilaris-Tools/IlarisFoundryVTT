## MODIFIED Requirements

### Requirement: Armed combat effect definition and lifecycle

An übernatürlich pre-effect MAY declare `armedCombat` with the legacy serialized `nextSuccessfulAttack` trigger, scope (`melee`, `ranged`, or `any`), an attack or damage contribution, bounded integer inputs, and optional charges. The editor SHALL describe this as the next matching attack. An optional attack-bonus amplification SHALL add its configured numeric bonus per purchased Mächtige QS without increasing charges unless charge amplification is separately configured. Matching attacks SHALL snapshot the effect, consume one charge after every outcome, and apply armed damage only on a confirmed hit. Creation and removal SHALL use [Actor embedded-document APIs](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) for [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html).

#### Scenario: Miss consumes without damage

- **WHEN** a matching armed attack misses or is successfully defended
- **THEN** its effect SHALL lose one charge and SHALL not add armed damage

#### Scenario: Final charge retains hit damage

- **WHEN** a matching attack hits with the final charge
- **THEN** the snapshot damage SHALL remain in that attack's Foundry-evaluable damage roll and the source ActiveEffect SHALL be removed

#### Scenario: Authored W dice evaluate as Foundry dice

- **WHEN** a confirmed hit adds five units of an armed `W6` damage contribution
- **THEN** the resulting Foundry Roll SHALL evaluate a five six-sided-dice addend (equivalent to `5d6`) without a string-term error

#### Scenario: Attack bonus amplification is independent

- **WHEN** a pre-effect with base +4 AT and +2 attack amplification is cast with two purchased Mächtige QS and one unamplified charge
- **THEN** the armed attack SHALL receive +8 AT and show one charge
- **AND** the next matching attack SHALL consume that charge regardless of outcome

#### Scenario: Legacy trigger label

- **WHEN** a user edits an armed pre-effect that stores `nextSuccessfulAttack`
- **THEN** the editor SHALL call it the next matching attack while preserving the stored trigger key
