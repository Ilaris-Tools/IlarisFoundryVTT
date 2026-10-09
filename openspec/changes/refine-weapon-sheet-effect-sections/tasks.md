## 1. Verify Weapon Sheet Contract

- [ ] 1.1 Verify ItemSheetV2/Item/ActiveEffect and embedded-document APIs against Foundry API docs (v14); check foundryvtt.wiki for relevant `foundry.utils.*` helpers.
- [ ] 1.2 Inspect both weapon templates, shared partial, legacy effect context and migration handler permissions/confirmation before editing.

## 2. Weapon Presentation

- [ ] 2.1 Present legacy and Item-owned enchantments under exactly one heading on melee and ranged sheets, retaining actions and damage-type display.
- [ ] 2.2 Add property empty-state text and a clear migration explanation/control restricted to handler-authorized users, with no automatic migration.

## 3. Unit Tests

- [ ] 3.1 Add/extend weapon sheet `_spec` cases for empty/legacy/Item-owned/mixed enchantments, empty properties and migration availability.

## 4. E2E Tests

- [ ] 4.1 Extend `e2e/cases/e2e-049-weapon-enchantments/e2e-049-weapon-enchantments.spec.ts` for both weapon types, one heading, mixed sources, actions and property empty state.
- [ ] 4.2 Run `npm install`, `npm test`, `npm run lint`; Restart and Status through `utils/foundry-lifecycle.mjs`, run focused E2E and record runtime verification.
