## Why

The profane skill dialog currently builds its talent list from talents owned by the Actor. A character without a purchased talent cannot select the talent named by a rule effect, even though the talent remains a valid context for that skill check. The manual beta review found this in A/B testing and requires a visible distinction between purchased and unpurchased choices.

## What Changes

- **BREAKING (roll selection):** Show every talent associated with the tested profane skill in the selected talent compendiums, including talents the Actor has not purchased. Keep an explicit skill check without a talent.
- Mark each choice as purchased or unpurchased in the German dialog. A named unpurchased talent supplies its talent identity to contextual effects while using the without-talent PW; a purchased one uses the existing PW(T).
- Preserve configured resistance talent selection and explain the behavior change in the beta release/forum communication notes. Existing Actor Items and compendium source data are not rewritten.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `dice`: Profane skill rolls expose all associated talents and resolve PW according to ownership while retaining the chosen talent as roll context.
- `supernatural-pre-effects`: Resistance dialogs can choose a configured associated talent even when the defending Actor has not purchased it.

## Impact

- Expected code: `scripts/dice/skill-dialog-options.js`, `scripts/skills/dialogs/fertigkeit.js`, its Handlebars template, and the existing resistance-dialog option builder as needed. Reuse the already configured `talentePacks`; no new compendium or persistent Actor field is planned.
- Foundry v14 API surface: [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html) and its owned Items; [CompendiumCollection#getIndex](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.CompendiumCollection.html#getIndex) for available talent metadata; [ApplicationV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.ApplicationV2.html) with [HandlebarsApplicationMixin](https://foundryvtt.com/api/v14/functions/foundry.applications.api.HandlebarsApplicationMixin.html) for the existing dialog. The existing `Ilaris.postSkillRoll` system hook carries the chosen talent; no new Foundry Hook event is planned. No new `foundry.utils.*` utility is planned.
- This modifies existing user-visible roll behavior. The change needs a release/forum note describing unpurchased talent selection and PW versus PW(T); rollback consists of reverting this change's code and dialog wording, without data migration.

## Testing Impact

- Unit: extend `scripts/dice/_spec/skill-dialog-options.spec.js` and `scripts/skills/_spec/skills-api.spec.js` for purchased, unpurchased, no-selected-talent, empty/invalid pack, and contextual modifier matching. Preserve the current purchased-talent and resistance regression cases; update only expectations that intentionally change.
- E2E: extend the existing skill-dialog and resistance cases so a test Actor with a profane skill and no owned talent still sees an associated talent, clearly marked unpurchased, and gets PW with a matching talent-only effect. A purchased talent must show PW(T). The test world needs a configured talent pack and one GM; a second player is unnecessary. Reuse the shared Actor/item fixtures where available and restore created data and settings.

## Proposal Self-Review

**Decision: PASS_WITH_NOTES**

- **Scope:** Limited to profane skill talent choices and the resistance dialog's use of the same choice model. Modifier stacking is a separate B03 finding.
- **Affected requirements:** `dice` and `supernatural-pre-effects` gain explicit selection and PW rules; existing resistance and contextual effect behavior must remain observable.
- **API evidence:** Actor ownership, compendium index loading, and ApplicationV2/Handlebars rendering are documented in the linked Foundry v14 API pages. No Foundry Hook signature is changed.
- **Testing impact:** Unit and E2E scenarios above cover both changed and preserved behavior; test expectations must not be loosened merely to match implementation.
- **Migration/rollback:** No stored schema change. Existing owned talents remain owned; unpurchased choices are derived at render time. Rollback is code-only.
- **UI ordering:** The talent selector stays at its current position; choices are grouped or labeled so owned status is visible without hiding unpurchased options.
- **Note:** The exact fallback when a selected talent pack is missing must be specified in design and tested before apply.
