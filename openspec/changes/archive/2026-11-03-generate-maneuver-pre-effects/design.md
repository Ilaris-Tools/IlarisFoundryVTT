## Context

`ManoeverSheet` inherits `PreEffectItemSheet`, so manual Pre-Effect editing and the common review partial already exist. The generator action and parser are spell-specific: the prompt describes spells and `parsePreEffectProposal` rejects `manoever`. Maneuvers also have `system.gruppe`, `input`, `modifications`, and `preEffects[].activation`; the review must not accidentally change those other fields.

## Goals / Non-Goals

**Goals:** Generate a conservative maneuver Pre-Effect candidate and reuse the current GM preview/accept/cancel workflow. Handle confirmed-hit and successful-defense direction explicitly.

**Non-Goals:** Generate maneuver input controls, modify attack roll adjustments, produce spells/zones, or automate ambiguous timing/target rules.

## Decisions

1. Extract the request/review orchestration from `UebernatuerlichTalentSheet` into a small shared service usable by `ManoeverSheet`; keep separate prompt contracts and validators selected by Item type. Consume maneuver-applicable patterns from `codify-pre-effect-authoring-knowledge`. Do not loosen the spell validator with a generic schema that admits spell-only fields for maneuvers.
2. The maneuver prompt receives name, group, rule text, existing input/modifications as context, and the existing Pre-Effects. It can propose `system.preEffects` only. Every proposed effect must specify a supported activation, meaningful outcome, and target direction; a successful-defense effect targeting the attacker must not be applied to the defender. Unknown branches remain manual.
3. Reuse the shared Handlebars review partial with a maneuver-specific button label, rule assessment, old/new JSON, explicit replacement opt-in, stale-document check, and GM-only access. The button sits before the shared Automation section.
4. Capture a snapshot of source text, group, input, modifications, and existing Pre-Effects. Acceptance fails if any relevant value changes. Preserve the existing `Item.update` path and avoid direct `_source` writes.

## API Surface

- [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html): read source and call `Item.update` only after GM acceptance.
- [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html): existing sheet context/actions, no new Foundry class.
- [ClientSettings](https://foundryvtt.com/api/v14/classes/foundry.helpers.ClientSettings.html): existing LLM URL, model and key settings.
- Hooks: none.
- `foundry.utils.*`: reuse `deepClone` for staged values where the existing review does; consult [community API guidance](https://foundryvtt.wiki/en/development/api) before adding helpers.

## Risks / Trade-offs

- A maneuver description may omit target or trigger → classify manual and produce no update.
- Cross-owner defense can apply to the wrong Actor if target direction is guessed → runtime E2E must assert effect ownership, and generator validation rejects unclear direction.
- Shared orchestration could regress spell generation → keep spell contract and existing E2E-059 coverage unchanged.

## Testing Strategy

Unit tests cover prompt, validator, field restriction, activation, target direction, stale review, GM gate, and spell regression. E2E-059 covers visible GM proposal/accept/cancel/player denial; E2E-035 covers one accepted defensive maneuver end to end. Use boundary mocks for the LLM response and actual Item documents for persistence.

## Migration Plan

No data migration. Disable the new button to roll back; accepted maneuver Pre-Effects remain ordinary supported data.

## Open Questions

The shared `ilaris-pre-effect-authoring` skill is defined by `codify-pre-effect-authoring-knowledge`; this change adds maneuver generator integration without copying its examples.
