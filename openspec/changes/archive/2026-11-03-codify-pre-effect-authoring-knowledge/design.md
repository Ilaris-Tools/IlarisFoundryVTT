## Context

The current `llm-prompt-builder.js` holds a long hand-written rules prompt. Agents have separately reasoned through many of the same spell patterns while authoring compendium Pre-Effects. A Codex `SKILL.md` cannot simply be sent unchanged to the in-game generator: it contains agent workflow instructions, while the generator needs a bounded, versioned subset of domain examples compatible with its schema and the selected Item type.

## Goals / Non-Goals

**Goals:** A useful authoring skill for agents and one maintained knowledge source shared with the spell and future maneuver prompt builders.

**Non-Goals:** Treat skill prose as executable rules, replace schema/runtime validators, infer unavailable pack data, or automatically modify existing Items.

## Decisions

1. Store domain patterns in a small structured repository asset, with IDs, applicability (`spell`, `liturgy`, `maneuver`), rule cues, supported output shape, manual boundary, and valid/invalid examples. This is the maintained source. A short `.codex/skills/ilaris-pre-effect-authoring/SKILL.md` gives the agent an authoring workflow and points to the asset; it does not copy its examples.
2. Have prompt builders select relevant patterns and render them into the model's system context. The generator consumes the structured asset, not `SKILL.md` directly. This keeps agent-specific instructions and provider details out of the user-facing generator. The file format must be browser-loadable in the packaged system; prefer a static ES module over a new runtime fetch dependency unless build inspection proves otherwise.
3. Keep authoritative dynamic facts separate: configured skill/talent pack indexes, damage types, Actor paths, and runtime capability enums are supplied or validated by existing code. Patterns explain how to use those facts; they must not hardcode current pack membership or grant unsupported target fields.
4. Every supported example runs through the production parser/validator in tests. An example marked unsupported must be rejected or classified manual. This catches drift when Pre-Effect schema or capabilities change.

## API Surface

- [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) and [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html): existing authoring/review context; this change adds no direct Item write.
- Hooks: none.
- `foundry.utils.*`: no new helper is needed to load static guidance. Existing review `deepClone` remains unchanged. Check the [community wiki](https://foundryvtt.wiki/en/development/api) before introducing any new data transformation helper.

## Risks / Trade-offs

- Overlong prompt examples consume context and can distract the model → select only patterns relevant to the Item type and source rule cues, with a small deterministic cap.
- Guide drifts from implementation → production-parser tests and explicit applicability checks fail before release.
- Agent skill and generator may still interpret a rule differently → both see the same examples, but runtime validation and GM review remain the final gate.

## Testing Strategy

Unit tests verify skill reference paths, structured knowledge IDs and applicability, prompt selection, schema-valid examples, unsupported examples, and existing prompt regressions. E2E-059 verifies that guide-backed suggestions still appear in GM review; E2E-027 and E2E-035 remain runtime behavior checks once B09 and maneuver support are applied.

## Migration Plan

No Item migration. Revert prompt selection to roll back; existing authored data is unchanged.

## Open Questions

The exact static asset path is an implementation choice, subject to a packaging check. No separate provider-specific skill is planned.
