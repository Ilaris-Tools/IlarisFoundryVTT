## Purpose

Persistent and timed enchantments on selected existing weapons.

## Requirements

### Requirement: Spells can enchant selected existing weapons

An enchantment SHALL persist provenance, duration/persistence, magic classification, and configured combat metadata on the selected weapon.

#### Scenario: Bannschwert enchants one weapon

- **WHEN** Bannschwert succeeds for a selected weapon
- **THEN** it SHALL be magisch and gain +2 for banning summoned entities
