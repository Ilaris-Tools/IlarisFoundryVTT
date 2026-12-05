## Context

Ignifaxius already stores `system.ballistic.enabled: true`, while the LLM contract only permits `preEffects`, `zone`, and `spellModifications`. The form validator rejects a nonempty profile and requires a Pre-Effect, so a pure “Gezielter Strahl” form cannot be proposed. The cast dialog has existing target-zone choices for other maneuvers but no structured spell-form link to that choice.

## Goals / Non-Goals

**Goals:** Generate a validated ballistic flag and a playable aimed-strike form, with field-level review and no silent overwrite.

**Non-Goals:** Infer arbitrary attack forms, automate flight/cover geometry, or let model text execute code.

## Decisions

1. Extend the explicit allowlist with `ballistic: {enabled: boolean}` and a small, validated form profile subset: `difficulty` (bounded numeric penalty) and `aimedHitZone: {enabled: true}`. A form with either supported profile effect is meaningful without `preEffects`. Reject unknown profile keys and contradictory `ballistic`/form combinations. Alternative: accept arbitrary form profiles; rejected due schema drift and unsafe overwrites.
2. Reuse the existing spell form normalization and cast-dialog controls, adding one session-local hit-zone choice for `aimedHitZone`. The chosen zone is supplied to the existing damage/defense summary; the -4 difficulty applies only while the form is selected. If the runtime cannot yet consume the zone for all damage paths, the preview must say exactly which consequence remains manual.
3. `buildAcceptedPreEffectUpdate` keeps independent selection for `ballistic` and `spellModifications`, checks source and current values, and merges a new form by stable ID rather than replacing unrelated saved forms. Duplicate names/IDs cause review conflict, not silent replacement. The preview lists each field that will change and any manual remainder.
4. Coordinate the modifier schema with `centralize-supernatural-stacking`: newly generated modifiers SHALL follow the world policy and omit a local stacking instruction once that change is applied. This does not affect ballistic or aimed-form validation.

## API Surface

- Classes: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) `update`; [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html); [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html) target context.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: `foundry.utils.deepClone` for reviewed field snapshots, after checking existing usage. Check [community API guidance](https://foundryvtt.wiki/en/development/api) for supported helpers; do not bypass `Item.update`.

## Risks / Trade-offs

- The model may falsely infer ballistic or an aimed form. A strict parser, GM opt-in, and comparison with source text mitigate this; uncertainty remains visible as manual.
- Replacing whole `spellModifications` could erase user forms. Merge by stable ID and require explicit conflict resolution.
- “Gezielter Strahl” may need more runtime wiring than the generator itself; its UI and roll behavior must pass E2E before claiming full automation.

## Migration Plan

Existing Items and prompts remain valid. New proposals may include additional allowed fields; no eager Item rewrite. Rollback leaves already accepted Item updates intact, so authors may restore from Item backup or undo the specific reviewed fields.

## Testing Strategy

Unit tests cover parser boundaries, profile normalization, review merge/conflicts, and stale-source checks. E2E stubs an Ignifaxius response, accepts the two fields, reopens the Item, casts with and without the form, and verifies -4 and a selected zone. Use a GM author and player target in the E2E world; restart Foundry for code/template changes.
