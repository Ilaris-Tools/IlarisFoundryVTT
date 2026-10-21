# Apply Audit

## Existing roll contract

- `scripts/dice/wuerfel.js` opens ordinary profane checks from `actor.profan.fertigkeiten`; it previously passed only `skill.system.talente` to the dialog.
- `scripts/effects/pre-effects/resist-handler.js` independently built the same owned-only list for configured resistance checks.
- `scripts/effects/concentration-lifecycle.js` and `scripts/effects/pre-effects/summoned-creatures.js` also open `FertigkeitDialog` with the legacy `talentList` shape. The dialog retains that shape as a compatibility input and treats those named legacy choices as owned. Attribute, free-skill, and simple checks are unaffected.
- Before this change, named selections and the generic talent choice used PW(T), while the explicit no-talent choice used PW. The dialog passed its selected name into the Ilaris modifier resolver and emitted it in `Ilaris.postSkillRoll` under `payload.talent.selectedName`. Existing system hook consumers (`concentration-lifecycle`, `nachbrennen-effect`, `opposed-escape`, and `summoned-creatures`) read other payload fields and require no change.

## Generic choice decision

`Talentprobe mit allgemeinem Talent` has no specific talent identity and retains its legacy PW(T) behavior only when at least one associated talent is owned. The control is hidden when all offered named talents are unpurchased. A stale or manipulated `-1` form value also falls back to PW with no talent context. This keeps the generic path from granting PW(T) to an Actor who bought no talent.

For a named unpurchased choice, `usesTalent` remains true because the player selected a talent context. A separate `usesPWT` flag controls the preview's `Basis PW` versus `Basis PW(T)` label; this prevents a contextual effect from being lost merely because ownership is absent.

## Source and fallback

The ordinary and resistance openers both use `buildAssociatedTalentOptions`, which requests `type` and `system.fertigkeit` from configured `talentePacks` indexes. The helper unions exact-name matches with prepared and embedded Actor talent Items, deduplicates and sorts the names, and records missing pack identifiers while logging a warning. It does not import or create talent Items.
