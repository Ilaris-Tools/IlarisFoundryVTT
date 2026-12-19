## Context

`UebernatuerlichDialog._angreifenKlick` evaluates a roll, posts it with `flags.Ilaris.spellCast`, then `applyEnergyCost` updates the actor and posts a second success/cost message. The first message ID is evidence used by ballistic, zone and GM-request paths. A live test on Foundry v14 with Dice So Nice 6.4.6 observed the second message before the roll-complete event, with a successful real UI cast. The feature must work without the module and must not block automation on an animation.

## Goals / Non-Goals

Goals: one result-bearing Roll message per rolled cast; accurate outcome and actual modified cost; preserve permissions, existing calculation semantics, side effects, IDs and hooks; honor optional Dice So Nice presentation.

Non-goals: install or require Dice So Nice, implement a fixed timer or a new Dice So Nice settings panel, delay actor updates or all spell automation until animation ends, change manual accounting semantics, or guarantee every downstream visual cue is hidden. No compendium data changes are planned.

## Decisions

1. Separate cost computation/application from chat rendering using the existing cost logic. Calculate the same actual cost once for a rolled spell, apply actor resource/wound changes once and render the outcome and cost into the primary Roll message before posting. Ensure the resource update and message-creation failure path is explicit and does not silently charge twice or apply spell effects without cast evidence. Investigate existing failure semantics before choosing order.
2. Retain the evaluated Roll in the primary `Roll.toMessage` output and preserve its roll mode, `spellCast` flags and resulting ID. Preserve the existing hook arguments, cancellation behavior and ordering relative to their documented observable effects; verify current callers before any reordering. Shared roll helpers must keep their existing behavior for other dialogs.
3. Use a focused Handlebars template or partial and structured data, not a second result ChatMessage. Display spell name, outcome and actual energy cost in the flavor, followed by Foundry’s rendered roll, all in one chat card. Preserve critical, fumble, modifier and difficulty information as well as insufficient-resource warnings. When the current flow does not calculate an outcome or cost (for example no numeric difficulty), preserve that behavior rather than inventing one.
4. Manual `_energieAbrechnenKlick` has no Roll to animate; keep its result immediately available and retain its cast evidence and ballistics workflow. Do not invent a Roll or wait for a module.
5. A normal Roll message is sufficient for Dice So Nice to detect it. Do not directly invoke `showForRoll`, add a module dependency or delay mechanics. Honor the module's own immediate-display setting. If a distinct necessary follow-up chat message provably spoils the outcome, document it and assess an optional documented companion link separately; never change whisper/blind recipients or assume a global timer synchronizes clients.

## API Surface

- [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html) `evaluate`/`toMessage`; [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) and its roll visibility/identity; [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) `update`; [renderTemplate](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html).
- Existing Ilaris `Ilaris.preAngriff` and `Ilaris.postAngriff` hook invocation and global mirrors are system contracts, not new Foundry hooks; inspect their current signatures and all listeners. No Dice So Nice hook is required for implementation. Dice So Nice's documented [roll integration](https://riccisi.gitlab.io/foundryvtt-dice-so-nice/api/integration/) and [roll-complete hook](https://riccisi.gitlab.io/foundryvtt-dice-so-nice/api/hooks/) can be used as test observations.
- No new `foundry.utils.*` helper is assumed. The community wiki API index was checked; it did not provide readable helper guidance in this environment. Verify any helper chosen during apply.

## Risks / Trade-offs

- [Posting fails after an actor update] → define and test failure behavior, preserving resource accuracy and preventing duplicated updates or effects.
- [Automation reveals the result through additional messages, actor data, zones, or effects] → inspect and report the exact flow; do not claim presentation is entirely spoiler-free or silently delay game mechanics.
- [Player-specific Dice So Nice settings and speeds differ] → use local module presentation and test multiple clients; do not use global waits.
- [Roll secrecy changes] → check public, GM, blind and self roll card visibility from GM and player clients; preserve speaker and recipients.
- [Existing tests depend on two messages] → inspect each assertion against the intentional card merge and retain coverage for cost, result and side effects.

## Testing Strategy

Unit-test the existing real calculation paths and boundary mocks for success/failure, cost modifications, critical/fumble, optional difficulty, manual accounting, resource failures, cast evidence and unchanged hook contracts. Update `scripts/combat/_spec/uebernatuerlich_roll.spec.js` and shared dice tests only where appropriate. Add deterministic isolated browser coverage for actual card content and resource state, optional Dice So Nice on/off and immediate/deferred behavior; use separate GM and player contexts for permissions. Inspect remaining follow-up messages and keep diagnostics. Run relevant existing `e2e-009-uebernatuerlich-dialog`, ballistic and zone cases with meaningful assertions preserved.

## Migration Plan

No world-data or compendium migration. Old chat cards remain historical documents. Rolling back restores the earlier two-message behavior for new rolls.

## Open Questions

The live test confirmed the current spoiler but not the proposed implementation. Whether specific downstream automation messages need future presentation work must be established through the test and reported without broadening this change silently.
