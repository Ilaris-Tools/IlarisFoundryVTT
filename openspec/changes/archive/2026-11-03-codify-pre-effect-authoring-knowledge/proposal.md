## Why

Repeated manual authoring of spell Pre-Effects has produced useful Ilaris-specific decisions that are still scattered across changes, tests, and the generator prompt. A maintained skill can guide agents through those decisions, while the in-game generator should use the same rules and examples instead of relying on an independent prompt copy.

## What Changes

- Add an `ilaris-pre-effect-authoring` Codex skill for designing and reviewing Pre-Effects for spells, liturgies, and maneuvers. It distinguishes narrative text, supported mechanics, partial automation, and rules needing runtime work.
- Create one versioned, structured authoring knowledge source with concise rule patterns, valid data shapes, counterexamples, and capability boundaries. The skill references this source; the generator consumes the applicable entries when constructing its prompt.
- Include patterns for instant damage versus independent resistance, skill/talent pairs, damage-type side effects, outcome branches, actor/item targets, activation and target direction for maneuvers, and manual remainders. Validate examples against the production proposal contract.
- Keep runtime validation, configured pack names, and GM acceptance authoritative. This is additive guidance; it does not migrate Items or enable unsupported rules.

## Capabilities

### New Capabilities

- `pre-effect-authoring-knowledge`: One maintained source of domain authoring guidance shared by agent skill and in-game generator.

### Modified Capabilities

- `llm-pre-effect-generation`: Inject applicable shared guidance into spell and maneuver prompts without duplicating or overriding runtime validation.

## Impact

- New `.codex/skills/ilaris-pre-effect-authoring/` skill and a repository-owned structured guidance file; prompt builders, tests, and documentation. B09 and maneuver generator proposals should consume this change before adding their mode-specific examples.
- Foundry API touched by prompt context: [Item](https://foundryvtt.com/api/v14/classes/foundry.documents.Item.html) and [ItemSheetV2](https://foundryvtt.com/api/v14/classes/foundry.applications.sheets.ItemSheetV2.html). Hooks: none. Utilities: none required for the static guide; existing `foundry.utils.deepClone` remains in proposal review.

## Testing Impact

- Unit: assert the guide is parseable, every example matches its declared supported schema, prompt mode selects relevant rules, and a changed guide alters both skill references and generated prompt evidence without duplicated copies. Preserve existing prompt/validator tests.
- E2E: extend E2E-059 to observe a guide-backed spell proposal and maneuver proposal after that feature lands; existing E2E-027/035 remain runtime regression cases.
- Environment: isolated `ilaris-e2e-world-v14363-r1`, GM for authoring and player for outcome flows. Use existing E2E fixtures; no compendium mutation is planned.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES.** Scope is reusable authoring knowledge and its integration, not new game mechanics. The new capability and modified LLM requirement are identified. Foundry Item and ItemSheetV2 API references are listed; static guide loading needs a packaging check during apply. Unit and E2E impact is explicit. No data migration is needed; removal of prompt injection restores the previous generator while existing Items remain intact. UI ordering is not applicable because this change adds no control. The exact file format is a design choice; it must be loadable by the browser and readable by the skill without a second maintained rules copy.
