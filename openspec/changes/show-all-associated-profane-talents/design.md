## Context

The Actor's prepared profane skill currently receives only owned `talent` Items. `buildFertigkeitProbeDialogOptions()` turns that owned subset into `talentList`; `FertigkeitDialog` hides its selector when the list is empty. The resistance handler builds the same owned-only list independently and falls back to `ohne Talent` when a configured name is absent. The selected talent name is already passed to the semantic modifier resolver and the `Ilaris.postSkillRoll` payload. Talent compendium Items already identify their parent skill through `system.fertigkeit` (for example, Zähigkeit → Selbstbeherrschung).

## Goals / Non-Goals

**Goals:** Offer all talents from configured profane talent packs for the tested skill, indicate ownership, use PW for unpurchased and PW(T) for purchased named talents, and retain the selected name for contextual effects and chat/roll consumers.

**Non-Goals:** Grant ownership, change advancement costs, change supernatural talent handling, change Ilaris stacking, or add a persistent Actor field.

## Decisions

1. Build a shared async option loader for the ordinary skill opener and resistance handler. Read the selected `talentePacks` using the documented `CompendiumCollection#getIndex({fields: ['type', 'system.fertigkeit']})`; filter `talent` entries by the skill's exact canonical name, deduplicate by name, and mark ownership by matching the Actor's prepared skill talents. Keep owned talents available if a configured pack is missing, so a broken pack setting does not remove existing roll choices. A missing pack should produce a diagnostic, not a silent false claim that no talents exist. Reuse the established pack setting and existing Item metadata; do not clone or import Items.
2. Represent options as `{name, owned}` rather than a bare name map, while retaining a compatibility path for existing callers that pass `talentList`. The dialog uses the selected option's ownership to choose PW or PW(T), and always uses its name as the semantic `talent` context. The explicit `ohne Talent` option retains PW and empty talent context. The generic `Talentprobe mit allgemeinem Talent` control requires review during apply so it cannot bypass ownership semantics; preserve it only where an existing rule or caller needs it.
3. Keep selection in the existing Handlebars template and render German option labels such as `Zähigkeit · erworben` and `Zähigkeit · nicht erworben`. Show the selector whenever associated options exist, regardless of Actor ownership. A configured resistance talent is preselected when it exists in the pack even if not owned. If the configured name is absent from both packs and owned data, use the existing `ohne Talent` fallback and a clear diagnostic in authoring or logs; do not invent a talent.
4. Preserve selected talent identity in the existing roll context, without modifying the resolver's source or stacking rules. Later B03 work may change cross-target comparison; this change must not mask that finding.

## API Surface

- [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) provides owned Item data; [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) provides talent names and `system.fertigkeit` without importing documents.
- Existing dialog extends [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) via [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html). Prepare structured context in JavaScript and render options in its current `.hbs` file.
- No Foundry Hook listener is added or changed. The existing `Ilaris.postSkillRoll` is a system Hook emission, with its current payload preserved. No new `foundry.utils.*` helper is required. The community wiki API page was requested during proposal work but timed out; the apply task requires checking it again before adding any helper.

## Testing Strategy

- Unit-test the shared option builder with a real-shaped compendium index and purchased/unpurchased Actor data; test duplicate names, empty settings, missing pack, and an owned talent absent from packs. Extend the existing dialog tests to assert PW versus PW(T) and selected talent name in resolved context. Use boundary fakes for Foundry pack/index access rather than `jest.mock` for internal modules.
- Extend the existing E2E skill-dialog and resistance flows with one skill whose pack provides two talents, only one owned. Assert visible ownership labels, unpurchased PW, purchased PW(T), talent-only effect matching, and configured unpurchased resistance selection. Reuse shared test Actor setup and restore any settings.

## Risks / Trade-offs

- [Large pack index load] → Request only required index fields and use Foundry's index cache; avoid `getDocuments()` for every dialog open.
- [Duplicate or renamed talent names] → Deduplicate deterministically by canonical name, retain owned entries, and document that name-based mapping follows the current data model.
- [Existing caller shape] → Keep a compatibility adapter until all dialog openers are converted and covered.
- [Rule ambiguity for generic talent choice] → Audit its callers before implementation; do not silently award PW(T) to an unpurchased named talent.

## Migration Plan

No document migration. Deploy the new selection code and German labels, then publish a forum/release note explaining that unpurchased associated talents are now selectable but use PW. Roll back by reverting this code; owned Items and compendium data are unchanged.

## Open Questions

No blocking rule question for named talent choices. During apply, confirm whether the generic `Talentprobe mit allgemeinem Talent` option has an intentional rule case and document its allowed PW behavior.
