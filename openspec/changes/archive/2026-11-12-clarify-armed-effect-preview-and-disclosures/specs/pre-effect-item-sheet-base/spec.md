## ADDED Requirements

### Requirement: Pre-Effect disclosure follows its title

The Pre-Effect accordion summary SHALL present the effect name before its open/close disclosure control. The control SHALL remain keyboard accessible, retain its accessible labeling, and allow the title, control, and summary chips to wrap without clipping.

#### Scenario: Disclosure is positioned after the Pre-Effect name

- **WHEN** a Pre-Effect card is rendered in an Item sheet
- **THEN** its title SHALL appear before the `Öffnen` or `Schließen` disclosure control
- **AND** the control SHALL remain operable by keyboard and its state SHALL remain understandable to assistive technology
