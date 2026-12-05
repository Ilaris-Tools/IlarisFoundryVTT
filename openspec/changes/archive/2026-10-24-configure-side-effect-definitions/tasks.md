## 1. API and Data Contract

- [x] 1.1 Verify DialogV2, ApplicationV2, ClientSettings, and renderTemplate usage against Foundry API docs (v14).
- [x] 1.2 Check foundryvtt.wiki for relevant `foundry.utils.*` helpers; implement and register the validated side-effect definition setting.
- [x] 1.3 Add pure helpers for damage-type key validation, label-to-ID binding, mapped damage type filtering, and opt-in missing-default repair.

## 2. Editor and Runtime

- [x] 2.1 Add General-settings side-effect definition editing and a deliberate missing-default repair action.
- [x] 2.2 Replace damage-type free text with searchable validated completion and preserve unresolved existing IDs.
- [x] 2.3 Derive Pre-Effect `Nebeneffekte` options and associated damage types from settings, preserving orphan authored IDs.
- [x] 2.4 Resolve configured IDs to the six supported runtime behaviors and their label/attribute.
- [x] 2.5 Document GM configuration and repair in `docs/einstellungen.md`.

## 3. Unit Tests

- [x] 3.1 Extend `scripts/settings/_spec/damage-types.spec.js` for key and binding validation, filtering, and default repair.
- [x] 3.2 Add `scripts/settings/_spec/side-effect-definitions.spec.js` for registry validation and defaults.
- [x] 3.3 Extend `scripts/effects/_spec/elemental-side-effects.spec.js` and `scripts/items/sheets/_spec/pre-effect-item.spec.js` for configured and legacy behavior.

## 4. E2E Tests and Validation

- [x] 4.1 Update `e2e/cases/e2e-031-damage-type-settings` and `e2e-027-pre-effect-sheet-config` for the visible configured choice, persistence, and invalid text.
- [x] 4.2 Run the Foundry lifecycle helper and execute the affected E2E cases with setting restoration and UI screenshot; record `runtime-verification.md`.
- [x] 4.3 Run `npm test`, `npm run lint`, validate OpenSpec, and review the final diff.
