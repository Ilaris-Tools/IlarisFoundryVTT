## ADDED Requirements

### Requirement: Armed attack bonuses use the contextual modifier ledger

Each eligible armed effect captured in the attack-start snapshot SHALL be represented as an ephemeral AT contribution in the same context-sensitive resolver and selected/suppressed ledger as ordinary `ilarisModifiers`. The resolver context SHALL identify `melee` or `ranged` attack type and retain the available weapon skill/talent context. Armed candidates SHALL follow the configured Ilaris supernatural stacking or Foundry additive mode. The attack dialog SHALL use the ordinary modifier row/source naming conventions, show applied and suppressed AT candidates with their source and status, and present one AT subtotal/total without a duplicate armed row. The effect configuration sheet SHALL show the configured bonus and lifecycle facts, including one-use trigger, attack scope/source-item restriction, remaining charges, and hit-only damage, and explain that actual stacking is determined by the matching attack context. Since that sheet has no concrete attack context or competing-effect set, it SHALL NOT claim to display a selected/suppressed attack-time ledger or total. Neither sheet nor dialog SHALL claim that armed effects are absent from the modifier list.

Suppression of an armed candidate SHALL affect only its numeric AT contribution. It SHALL NOT cancel the attack's eligibility, prevent charge consumption, suppress hit-only damage, or change exhaustion cleanup. The existing armed trigger lifecycle remains: snapshot before the attack roll; optionally match only the originating source Item; a wrong attack scope or source Item does not consume a charge; every eligible matching attack consumes exactly one charge after resolution, including miss or successful defense; damage applies only on confirmed hit; and configured `onExhaust` owning-item and linked-marker deletion remains intact. An eligible charged effect SHALL consume its charge even when its numeric bonus is suppressed by a stronger supernatural contribution. The attack-start snapshot SHALL remain authoritative throughout the resolution and SHALL be processed at most once.

#### Scenario: Armed and ordinary supernatural attack bonuses compete in Ilaris mode

- **WHEN** an attack-start armed supernatural AT bonus and another matching supernatural AT modifier resolve in Ilaris mode
- **THEN** the strongest positive and strongest negative supernatural components SHALL be selected by the normal resolver policy
- **AND** the attack rows SHALL identify the applied and suppressed source contributions and show one total

#### Scenario: Armed bonuses use Foundry additive mode

- **WHEN** matching armed and ordinary modifiers resolve while Foundry stacking mode is configured
- **THEN** all eligible matching AT contributions SHALL be added according to the existing Foundry mode
- **AND** the ledger and attack total SHALL include each contribution exactly once

#### Scenario: Attack type constrains the armed context

- **WHEN** an armed effect is configured for melee, ranged, or any attacks
- **THEN** the resolver context SHALL contain the current melee or ranged attack type
- **AND** only the effect's already-matched eligible snapshot contribution SHALL enter that attack's ledger

#### Scenario: Suppressed armed bonus still consumes its matching charge

- **WHEN** a charged armed supernatural AT candidate matches the attack but loses to a stronger same-sign supernatural candidate
- **THEN** the candidate SHALL appear as suppressed and SHALL NOT change the resolved AT total
- **AND** exactly one charge SHALL be consumed after that attack resolves

#### Scenario: Suppression does not change a matching miss lifecycle

- **WHEN** a matching attack misses or is successfully defended and its armed AT candidate was suppressed
- **THEN** exactly one charge SHALL be consumed
- **AND** armed damage SHALL NOT be applied

#### Scenario: Suppressed AT candidate does not suppress hit damage or exhaustion cleanup

- **WHEN** a matching attack hits with an armed AT candidate suppressed and the final charge triggers `onExhaust: deleteOwningItem`
- **THEN** snapshot damage SHALL still apply to that hit
- **AND** the charge SHALL be consumed once and the owning Item and linked marker SHALL be removed according to the configured lifecycle

#### Scenario: Wrong scope or source item leaves charge intact

- **WHEN** an attack has a different scope or uses a different Item from a source-item-only armed effect
- **THEN** the effect SHALL not enter the attack snapshot or modifier ledger
- **AND** its charge SHALL remain unchanged

#### Scenario: Attack-start snapshot is not re-read or double-consumed

- **WHEN** attack resolution evaluates the same snapshotted armed effect through dialog refresh and final outcome handling
- **THEN** its numeric contribution SHALL come from the attack-start snapshot
- **AND** its lifecycle SHALL consume the charge no more than once
