## Context

The shared `sendResistPrompt` currently renders a fixed success sentence from `avoidTest.diminishedOnly` and no failure consequence. The serialized payload already carries the effective result, including wall proximity's configured `elementalSideEffectIds` and the form-resolved Aeolitus payload. The later target-owned callback resolves the outcome separately. Consequently a status can be correctly applied without either the original prompt or the immediate result saying which status was at stake.

## Goals / Non-Goals

**Goals:** Explain actual supported outcomes before rolling and report the result after resolution; distinguish automatic and table-managed components; preserve the existing roll and permissions semantics.

**Non-Goals:** Invent new game mechanics, infer effects from natural-language spell descriptions, add a second resistance test, relocate tokens automatically, change the wall or Aeolitus data, or infer unknown IDs as a known effect.

## Decisions

1. Derive a structured presentation from the same effective Pre-Effect and result-selection semantics consumed by the shared handler, and use existing localized status, damage and side-effect definitions. Explicit enabled `resistanceOutcomes.success`/`failure` replace their respective root result fields; otherwise failure uses the root and success uses diminished-only behavior or none, as applicable. Side effects handled independently of explicit outcomes must remain represented, without duplicates. Do not rely on a separate hardcoded spell-name lookup. Alternative: separate per-spell text was rejected because it drifts from house rules, selected forms, and configured settings.
2. Render clear success/failure lines between the source/test heading and the existing button. Include `Nachbrennen` for the configured fire-wall proximity outcome, `Niederschmettern` for base Aeolitus, and additionally `Zurückstoßen` with a GM-managed movement qualifier for _Sturm_. Values and labels are taken from the effective payload/world configuration; escape user-authored strings. Unknown or only partially representable outcomes receive a truthful generic description rather than an incorrect success/no-effect claim. An explicit success effect must not be labelled `keine Wirkung`.
3. Present actual resolution only after the existing handler successfully processes the chosen branch, with a distinct table-managed label where applicable. A cancelled, unresolved or failed application must not claim success, and one event must not produce repeated result messages when clicked again. Preserve existing target/GM whispers and other visibility semantics; do not disclose private details by broadening recipients. Existing side-effect/GM notices should be reused or reconciled to avoid conflicting duplicates. Alternative: a prompt-only hint does not explain what was actually applied after a test.
4. Keep the data and UI backwards compatible. Snapshotted requests or disabled/unknown definitions must remain safe; no retroactive reinterpretation or world migration. A presentation result should not modify authoritative effect payloads. If reliable confirmation is unavailable for a class of outcome, report that it must be checked rather than inventing successful application.

## API Surface

Use existing [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) creation/update and [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) outcome context. The existing [`renderChatMessageHTML`](https://foundryvtt.com/api/v14/functions/hookEvents.renderChatMessageHTML.html) hook registers the button interaction; verify its v14 signature and supported DOM usage before any changes. Reuse `foundry.utils.escapeHTML`, `foundry.utils.deepClone` only when appropriate, and existing project label/summary utilities; check the [community document/API guide](https://foundryvtt.wiki/en/development/api) and [utilities](https://foundryvtt.wiki/en/development/api/utils) before adding helpers. Prefer feature-specific Handlebars presentation if a larger change to rendered markup is needed.

## Testing Strategy

Unit-test actual resolved branch selection and labels, explicit success over legacy diminished behavior, unknown definitions, mixed/manual outcomes, escaped strings, duplicate IDs/events and cancelled/failed application. Maintain existing resist-handler and zone tests. In an isolated Foundry world, extend the real E2E-048 target-owner flow to assert KO prompt and actual Nachbrennen after failure, plus a success case; extend E2E-038 and E2E-042 Aeolitus cases to show only the consequences of the actually selected base or Sturm form after the proper defense path. Assert visible chat content and resulting Actor state, recipient visibility, one event/one result and exact fixture cleanup. Capture screenshots and browser diagnostics.

## Risks / Trade-offs

- [Payloads can contain multiple, conditional or partially supported results] → Derive from the same branch resolver and disclose uncertainty; never invent numeric rules.
- [User-authored labels can contain markup] → Escape all dynamic labels and spell names before rendering.
- [Events can be delivered or clicked more than once] → Reuse existing resistance event deduplication and verify both application and visible output.
- [Changes in world settings between prompt creation and resolution] → Match the actual effective payload and document/test the chosen label snapshot behavior; do not make the display imply different behavior from resolution.

## Migration Plan

No persistent schema or data migration. Existing prompts continue to resolve using their saved payload. Rollback restores previous chat presentation while retaining document and outcome data. Pack and restart only if implementation later changes compendium sources; otherwise use the documented code/template restart for E2E.
