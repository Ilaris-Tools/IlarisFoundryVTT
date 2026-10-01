## Why

_Ignisphaero_ currently creates a caster-owned Kugel with a two-owner-turn marker and a working `Detonieren` action. At the normal duration end, `expireEffect` deletes its Token instead of detonating, contradicting the spell text. The same gap would affect the five elemental Sphaero siblings.

## What Changes

- On natural expiry of a spell-sphere timer, detonate the linked sphere once through the existing GM-authoritative explosion path before cleanup. This modifies existing expiry behavior; it adds no new UI.
- Keep deliberate detonation available. A sphere already detonated, missing, or deleted because concentration was interrupted SHALL not explode again.
- Leave player-controlled movement, Blickkontakt, _Vorgegebene Bewegung_, and manually ended concentration for later scope; this proposal only automates normal duration end.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `detonatable-spell-spheres`: Require automatic single detonation at normal duration end in addition to deliberate detonation.

## Impact

- Code: `scripts/effects/combat-turn-hooks.js` expiry path and `scripts/effects/pre-effects/spell-spheres.js` detonation/cleanup integration. No source-data migration or dependency change.
- Foundry v14 APIs touched by the existing path: [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html), [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html), [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [Scene](https://foundryvtt.com/api/v14/classes/foundry.documents.Scene.html), [TokenDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.TokenDocument.html), [RegionDocument](https://foundryvtt.com/api/v14/classes/foundry.documents.RegionDocument.html), [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html), [Roll](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html). Hook: `updateCombat(combat, changed, options, userId)`; existing `combatTurn(combat, updateData, updateOptions)` and `combatRound(combat, updateData, updateOptions)` supply timer preparation. Global `fromUuid` and `foundry.utils.getProperty`/`deepClone` are reused; no new utility is required.

## Testing Impact

- Unit: extend `combat-turn-hooks.spec.js` and `spell-spheres.spec.js` for natural expiry, one explosion, radial damage, cleanup, no double detonation, and no explosion on concentration interruption. Preserve ordinary summon timer cleanup tests.
- E2E: extend the existing `e2e-051-ignisphaero-sphere` case with a duration-end path (not a new case per elemental clone), checking one explosion and no orphan Actor/Token/effect. One GM, caster owner, target Actor/Token, and active combat in the baseline world are required. Reuse its existing fixtures; promote a helper to `e2e/shared/` only if another case needs it.

## Proposal Self-Review

Decision: **PASS_WITH_NOTES**. Scope is restricted to natural timer expiry; the modified sphere requirement and manual beta boundaries are explicit. The v14 document/Hook/API surface is listed above and must be rechecked during application. Unit and one existing E2E path cover new behavior and regressions. No migration; rollback restores timer cleanup without explosion. UI ordering is not applicable. Note: implementation must distinguish natural expiry from concentration-driven deletion and resolve possible concurrent detonation requests exactly once; the design and tests below make this a gate, not an assumption.
