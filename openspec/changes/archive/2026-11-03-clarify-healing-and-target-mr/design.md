## Context

`shared-dialog-helpers.js` already resolves the healing pool from damage-type behavior but emits generic “Einschränkungen.” The supernatural dialog shows target MR as a component calculation. The requested UI shows the final target-owned value while leaving numeric resolution unchanged.

## Goals / Non-Goals

**Goals:** Pool-specific healing nouns, clear target MR ownership, and unchanged numerical outcomes.

**Non-Goals:** Change wound thresholds, the MR challenge protocol, or reveal hidden target data.

## Decisions

1. Centralize chat wording in a small pure formatter that receives the resolved health pool, amount, and LEP mode. Use “Wunde/Wunden” for wound threshold healing, “Erschöpfung” for exhaustion, and the existing LEP amount wording for LEP mode. Alternative: branch on the damage-type label; rejected because custom type labels need not name the pool.
2. In the resolved MR section render “Magieresistenz des Ziels: N”; retain D20 and MR components in the internal challenge object for calculation and diagnostics. Do not display the breakdown by default. Alternative: reveal it in a tooltip; defer unless a concrete user need arises.

## API Surface

- Classes: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `update`, [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) `create`, and [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) rendering.
- Hooks: none added, listened to, or triggered explicitly.
- Utilities: no new `foundry.utils` dependency; check [community API guidance](https://foundryvtt.wiki/en/development/api) before adding helper code.

## Risks / Trade-offs

- Hiding the MR arithmetic reduces immediate diagnostics. The challenge object retains the values; an optional detail view can be added later without affecting casting.
- Custom healing types still map correctly because wording is based on behavior flags, not names.

## Migration Plan

Presentation-only change; no stored-data migration. Previous messages remain as logged. Rollback restores prior templates and formatter.

## Testing Strategy

Pure formatter tests cover both pools and quantities. E2E-030 checks actual chat text and unchanged health updates; E2E-039 checks the target-owned final MR label and same numeric casting difficulty. Restart Foundry before E2E.
