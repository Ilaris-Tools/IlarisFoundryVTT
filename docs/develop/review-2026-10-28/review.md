# Beta review follow-up — 28 October 2026

Scope: follow-up to A06, B02, B05, B06, B08, B09, B10 and C03 in the manual beta review. This is a review of the current branch and test world, not an implementation. Screenshots marked _runtime_ were captured from `ilaris-e2e-world-v14363-r1` as `e2e-player`; screenshots marked _user_ were supplied with the report. The current compendium source was inspected separately from the user's owned copies. A screenshot of a source item does not prove that an older owned copy has been synchronized.

The local runtime reports Node.js `v24.22.1` and npm `11.19.1`.

## Executive findings

| ID  | Decision                                 | Evidence and required action                                                                                                                                                                                                                                                                                                                     |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B09 | Confirmed defect                         | The LLM prompt offers `avoidTest.enabled: false`, but validation rejects the field unless `enabled: true`. Ignifaxius does **not** need an independent resistance test. Omit `avoidTest` entirely when none is warranted. Move the generator entry point above the Automation section.                                                           |
| A06 | Confirmed authoring/visibility gap       | System Bannschwert changes a weapon's `system.schadenstyp` to `MAGISCH` and E2E proves the combat result, but its item-target settings are invisible in the spell editor. Expose target, transformation, and effective weapon state in the UI.                                                                                                   |
| B02 | Confirmed ambiguity and stale owned data | Fire's configured Nachbrennen is automatic. The owned HatAlles Ignifaxius additionally has an explicitly selected Nachbrennen, which creates an extra resistance request. The system source has no such explicit selection. The spell's ballistic flag is stored but not visibly explained in its sheet. Separate and validate these mechanisms. |
| B06 | Corrected finding                        | Tlalucs **has two** structured modifications, Miasmasphaero and Miasmafaxius. Their exclusive group is missing, so both can be selected. Group them and improve their layout.                                                                                                                                                                    |
| B05 | Confirmed coverage gap                   | A resistance skill/talent from a player character can be absent on a creature. Resolution needs a defined fallback or explicit manual decision rather than an invented value.                                                                                                                                                                    |
| B08 | Confirmed readability gap                | Nachbrennen's applied effect does not explain its rule or useful remaining duration in the effect UI. Keep the lifecycle behavior but make it legible.                                                                                                                                                                                           |
| B10 | Separate issue                           | The “skill roll without talent” option remains a distinct profane-roll question. The latest comment about failed defense concerns **C03**, not B10. No behavior change is inferred here.                                                                                                                                                         |
| C03 | Confirmed functional defect              | A failed defense can still leave Niederwerfen unapplied: the attack roll has no fixed success target, so its generic `success` is false; the Pre-Effect processor rejects it even after the defense comparison confirms a hit. Pass the confirmed-hit outcome to the maneuver effect dispatch.                                                   |

## Visual evidence

### B09 — Where the resistance test is configured

The live Tlalucs source editor shows the **Widerstands-Probe** section inside an enabled Pre-Effect. This is the UI location for spells that truly grant an independent resistance test. Ignifaxius should have no such section. A user creates one with **+ Automatisierung hinzufügen → Widerstandsprobe**; the generator must not fabricate a disabled `avoidTest` object.

The Tlalucs screenshot also shows `Zähigkeit (nicht verfügbar)` in this player session. That is a separate availability warning in the editor, not proof that the creature resistance path works or fails.

![Runtime: Tlalucs resistance fields](evidence/runtime-tlalucs-resistance.png)

The live Ignifaxius source editor has a direct fire-damage Pre-Effect and no independent resistance section. Its Nachbrennen checkbox is unselected because that side effect comes from the Feuer damage type. The source spell still does not visibly label its ballistic setting.

![Runtime: Ignifaxius source Pre-Effect](evidence/runtime-ignifaxius-automation.png)

The current generator button sits at the bottom of Automation. The proposed location is directly after the standard spell configuration and before the Automation heading, because it generates the whole spell proposal, not only a single Pre-Effect.

![User screenshot: current generator position](evidence/user-b09-generator-position.png)

### A06 — Bannschwert

The live system-source editor labels its Pre-Effect “Noch keine Wirkung” and shows no item-target or `MAGISCH` control, although the source data contains an item-target override. This makes the enchantment impossible to understand or edit from that screen.

![Runtime: Bannschwert source Pre-Effect](evidence/runtime-bannschwert-editor.png)

### B02 and B06 — Actual owned configurations

The user's owned Ignifaxius screenshot visibly selects an extra Nachbrennen checkbox and does not identify the stored ballistic profile. This is different from the system-source screenshot above; the discrepancy must be handled as owned-data drift rather than silently changing the source.

![User screenshot: owned Ignifaxius](evidence/user-b02-ignifaxius-pre-effect.png)

Tlalucs' two forms are visible to the user as adjacent independent checkboxes. The source JSON has both form definitions but `spellModificationGroups: []`.

![User screenshot: Tlalucs forms](evidence/user-b06-tlalucs-forms.png)

## Code and test analysis

| ID  | Existing automated evidence                                                                                                                                                                                 | What it actually proves                                   | Missing regression                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| B09 | `e2e-059-llm-pre-effect-review` uses a stubbed response and exercises preview/selection.                                                                                                                    | Review flow works for accepted fixture data.              | Real prompt/validator consistency for `avoidTest:false`, Ignifaxius classification, and generator placement.          |
| A06 | `e2e-049-weapon-enchantments` casts Bannschwert and asserts `MAGISCH` in combat and item changes.                                                                                                           | Runtime enchantment works.                                | Authoring and visibility of the item-target configuration in the spell sheet and effective value in the weapon sheet. |
| B02 | `e2e-042-ballistic-spell-resolution` tests cast/defense; `e2e-043-nachbrennen-effect` tests Nachbrennen resistance and lifecycle. Both refresh the owned spell's ballistic/pre-effect data from the source. | The clean system-source flow works.                       | An owned spell that has Feuer plus explicit Nachbrennen must not prompt twice; the ballistic state must be visible.   |
| B06 | `e2e-037-structured-spell-modifications` tests Miasmafaxius' profile.                                                                                                                                       | One form works when selected.                             | Miasmafaxius and Miasmasphaero cannot coexist; a grouped form is readable in the cast dialog.                         |
| B05 | Resistance tests use actors with suitable values.                                                                                                                                                           | Configured resistance works for those fixtures.           | Missing creature skill/talent with a deterministic, disclosed fallback or manual path.                                |
| B08 | `e2e-043-nachbrennen-effect` checks creation, phases and deletion.                                                                                                                                          | Lifecycle executes.                                       | Effect-row description and remaining duration shown to player/GM.                                                     |
| B10 | `e2e-006` and `e2e-026` cover talent-less rolls and fallback.                                                                                                                                               | Current behavior is intentional in tests.                 | No new assertion until desired rule/UI change is specified.                                                           |
| C03 | `e2e-035-maneuver-pre-effects` calls the processor with a successful result.                                                                                                                                | Niederwerfen can create Liegend after resistance failure. | Full attack → failed defense → resistance → Liegend path, plus successful-defense negative path.                      |

### Why C03 is not covered by the green E2E test

`scripts/combat/dialogs/angriff.js` rolls without a fixed `success_val`, compares attack and defense later, and dispatches the original attack roll. `scripts/dice/wuerfel_misc.js` records `success: false` for a normal roll without a target. `scripts/effects/pre-effects/pre-effects-processor.js` returns early on `!rollResult.success`. The direct processor E2E supplies success explicitly and therefore cannot catch this integration defect. This conclusion is a code-path finding; the current review did not mutate the test world to force a full combat screenshot.

## Proposed changes

1. `fix-llm-spell-proposal-contract` — B09 prompt/validator alignment and generator placement.
2. `expose-item-enchantment-authoring` — A06 item-target editor and effective weapon state.
3. `clarify-elemental-side-effects-and-ballistics` — B02 distinction, duplicate prevention, ballistic visibility, and B08 Nachbrennen information.
4. `group-tlalucs-spell-forms` — B06 exclusive group and cast-dialog layout.
5. `apply-maneuver-effects-after-hit` — C03 confirmed-hit handoff.
6. `support-creature-resistance-fallback` — B05 missing creature skill/talent behavior.

No proposal changes B10. The test-world's older owned Ignifaxius and Bannschwert copies should be updated or explicitly marked as stale when the related fixes are implemented; source compendium correctness alone does not update every owned copy.
