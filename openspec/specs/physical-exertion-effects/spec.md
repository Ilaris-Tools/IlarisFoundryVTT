## Purpose

Effect-owned exhaustion intervals triggered by physical skill and combat rolls.

## Requirements

### Requirement: Effects track physical-roll exertion independently

Physical skill and combat roll completion SHALL advance only matching effect-owned intervals. An effect SHALL contribute to exhaustion only when it explicitly configures a finite, positive `ilarisPhysicalExertion.interval`.

#### Scenario: Corpofesso applies exhaustion at its DH\* interval

- **WHEN** an affected actor completes enough physical rolls
- **THEN** its own Corpofesso effect SHALL apply one exhaustion outcome
- **AND** nonphysical rolls and another effect's interval SHALL remain unchanged

#### Scenario: Ordinary Active Effects do not cause exhaustion

- **WHEN** an actor completes a qualifying physical or combat activity while carrying ordinary Active Effects without a configured positive exertion interval
- **THEN** those effects SHALL neither advance exertion progress nor increase the actor's exhaustion
- **AND** an explicitly configured Corpofesso effect SHALL retain its own interval behavior
- **AND** a DOT-typed change without that interval SHALL remain on its separate owner-turn processing path, not advance exertion on skill or combat rolls
