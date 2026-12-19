## Why

A spell or liturgy roll currently produces a Roll chat message and a separate immediate success/energy-cost message. In an isolated Foundry v14 live test with Dice So Nice 6.4.6, the success message was visible while the roll animation was still running. A single roll card lets Dice So Nice reveal the outcome with its roll while keeping the module optional.

## What Changes

- Replace the two messages for a rolled spell or liturgy with one Roll chat card containing the spell name, roll, outcome, and actual calculated energy cost.
- Preserve the existing roll modes, critical/fumble rules, resource and wound updates, hooks, `spellCast` flags, cast message identity, automation and effect semantics. Manual success/failure accounting without a roll remains immediately usable.
- Let Dice So Nice control roll-card visibility when installed and active, respecting its own immediate-display preference. No module dependency, mandatory installation, fixed delay, or extra system setting.
- Investigate and document other visible follow-up effects or messages that may reveal an outcome during animation. Do not promise to hide every mechanical change or delay game logic.
- This modifies existing chat behavior; it does not require migrating saved data.

## Capabilities

### New Capabilities

- `spell-roll-result-chat`: A unified spell/liturgy roll card and optional Dice So Nice display behavior.

### Modified Capabilities

None.

## Impact

Primary touchpoints: `scripts/combat/dialogs/uebernatuerlich.js`, shared roll rendering in `scripts/dice/wuerfel_misc.js`, relevant Handlebars templates, and tests. Existing uses of the shared roll helper must remain unaffected. Foundry APIs: [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html) (`evaluate`, `toMessage`), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) (creation, roll modes and message identity), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) (`update`), and [Handlebars template rendering](https://foundryvtt.com/api/v14/functions/foundry.applications.handlebars.renderTemplate.html). Existing Ilaris hooks `Ilaris.preAngriff` and `Ilaris.postAngriff` and their global mirrors must retain their documented contract; no new Foundry or Dice So Nice hooks are required. No new `foundry.utils` helper is assumed. The [Dice So Nice integration](https://riccisi.gitlab.io/foundryvtt-dice-so-nice/api/integration/) observes ordinary Roll messages; test its current supported Foundry v14 version without creating a hard dependency.

## Testing Impact

Add unit coverage for combined output, success/failure, cost modifiers, criticals, missing difficulty, manual accounting, hook/cast provenance, update failures and roll modes. Adapt existing `scripts/combat/_spec/uebernatuerlich_roll.spec.js` and shared dice tests only where message count intentionally changes; preserve equivalent behavior assertions. Add a visible E2E case in an isolated Foundry world with a GM and a player, testing public and restricted rolls, Dice So Nice active/inactive and immediate/deferred settings. Reuse shared session, actor snapshot and diagnostics helpers; review `e2e-009-uebernatuerlich-dialog` and spell, ballistic and zone regressions rather than weakening them.

## Proposal Self-Review

PASS_WITH_NOTES. Scope is the rolled spell/liturgy chat outcome and its Dice So Nice presentation; follow-up spoilers are investigated and reported, not blanket-delayed. The new capability records the changed user-visible contract. Foundry API evidence is linked above, and the optional module uses its documented Roll-message integration. Tests cover altered message expectations and regressions, without requiring compendium data migration; rollback restores the old two-card presentation. UI order is spell name, outcome and actual cost in the flavor, followed by the Foundry-rendered roll. Dice So Nice behavior was observed in the isolated 6.4.6 baseline, but the proposed unified card still requires live verification.
