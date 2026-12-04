## Context

The defender owns the live defense dialog. The successful-defense dispatch currently supplies `this.actor` as target and source; for Binden that is the defender. Binden's `_source/` data specifies immediate `VT -X` as the maneuver check and a continuing `VT -X` effect against the opponent until the attacker's next initiative phase. The direct processor E2E supplies the attacker manually and misses this dispatch error.

## Goals / Non-Goals

**Goals:** Correct attacker target, preserve defender's immediate cost, apply one continuing effect, and verify expiry.

**Non-Goals:** Change Binden's numeric value, other maneuvers, or the generic resistance handler.

## Decisions

1. In the successful-defense branch, pass `attackingActor` as the effect target and the defending dialog Actor as source. Keep the confirmed defense roll and input value. The shared dispatch function remains the only effect-creation path. Alternative: special-case Binden inside the processor; rejected because target selection belongs to outcome dispatch.
2. Keep the legacy `DEFENCE` modifier for the current `VT -X` Binden check; it is the cost named in `system.probe`. The persistent Pre-Effect is the separate penalty on the attacker. Inspect the screenshot's two “Ilaris: Binden” rows for pre-existing effects versus duplicate creation before changing data.
3. When the defending player cannot update the attacker, route only a defense ChatMessage ID to the active GM. The attacker's roll message records the attacker, weapon, and selected target Actors; the defender's roll message records the defense weapon, linked attack message, and selected maneuver inputs. The GM resolves both messages and their authors, checks Actor ownership, speaker and Item identity, recomputes the critical/fumble result from the actual Rolls, and loads the canonical maneuver from the configured pack. The attacker-authored message records which defender Actors have already consumed this attack. A pair lock covers authorization and effect creation. This preserves automatic Binden across ownership boundaries without granting arbitrary target or effect writes to a socket payload.
4. Preserve `crit` and `fumble` on the live defense result, so the client resolution and GM verification use the same rules.

## API Surface

- Classes: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and its embedded-document APIs; [ActiveEffect](https://foundryvtt.com/api/v14/classes/foundry.documents.ActiveEffect.html); [Combat](https://foundryvtt.com/api/v14/classes/foundry.documents.Combat.html) initiative context; [ChatMessage](https://foundryvtt.com/api/v14/classes/foundry.documents.ChatMessage.html) flags, author, speaker, and Rolls; [Roll.toMessage](https://foundryvtt.com/api/v14/classes/foundry.dice.Roll.html#toMessage).
- Hooks: reuse the existing `Ilaris.postAngriff` defense-prompt hook and system socket listener; no new Foundry Hook is registered.
- Utilities: reuse current `foundry.utils.randomID`/`deepClone` where already used; check [community API guidance](https://foundryvtt.wiki/en/development/api) before new helpers.

## Risks / Trade-offs

- An attacker may have no owned Token but remains an Actor target; reuse the existing Actor resolution rather than token-only lookup.
- A repeat Binden use may legitimately create a second effect under current stacking policy; this change guarantees one creation per _one_ successful defense, not global deduplication.
- A cross-owner request requires both owner-authored roll messages. Missing or contradictory evidence rejects the effect; the GM can apply a disputed result manually. The attacker-message consumption flag prevents replay by the defender even if the defender edits their own message.

## Migration Plan

No persisted schema change. Existing wrong-side effects already in a world are not automatically moved; release notes advise checking/removing them. Rollback restores previous dispatch behavior.

## Testing Strategy

Unit tests drive the full defender-wins path, verify the immediate roll modifier, reject forged or mismatched message evidence, and cover concurrent replay. E2E stages a two-user Binden defense and checks target identity, count, and owner-turn expiry. Use `Status`/`Restart` lifecycle steps before E2E; `PackAndRestart` only if source data changes.
