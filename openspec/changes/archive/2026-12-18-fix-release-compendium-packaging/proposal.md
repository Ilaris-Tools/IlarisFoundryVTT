## Why

The 14.2.0 release built its compendiums but registered a manifest whose download pointed at the GitHub source archive. A tracked `tmp/` directory collided with the workflow's manifest redirection and the failing command was followed by successful log commands.

## What Changes

- Write release URLs directly to the staging directory and gate tagging and uploading on verification of the released manifest and ZIP.
- Reject packages whose advertised archive, embedded manifest, or declared LevelDB compendiums fail validation. Propagate compendium compilation errors to the workflow.
- Preserve the stable or prerelease flag selected for the run and prepare version 14.2.1 with the pending combat fixes and corrected source manifest URLs.

## Capabilities

### New Capabilities

- `release-compendium-packaging` validates the artifacts used to install Ilaris through Foundry.

### Modified Capabilities

None.

## Impact

- Affects GitHub Actions packaging, the release package validator, the compendium pack CLI entry point, `system.json`, and the changelog.
- The [Foundry system manifest](https://foundryvtt.com/article/system-development/) governs installation and the [Foundry CLI](https://github.com/foundryvtt/foundryvtt-cli) continues to compile the packs. No Foundry runtime classes, hooks, utilities, or migrations are required.

## Testing Impact

Exercise the release artifact gate with a clean build and with the original 14.2.0 manifest, an archive missing a declared pack, and a mismatched embedded manifest. Run existing JavaScript tests and lint.

## Proposal Self-Review

**PASS**

- **Scope and requirements.** The design and tasks cover the staging collision, the exact artifacts presented to users, and the 14.2.1 release preparation.
- **API evidence.** The Foundry manifest fields and the current Foundry CLI usage are documented. Foundry runtime APIs are outside scope.
- **Testing impact.** Positive and negative package-level tests cover the published failure and the new artifact gate. The existing Jest suite checks gameplay regressions.
- **Migration and rollback.** No world migration is involved. Failures abort the release before tagging and can be corrected by rebuilding.
- **UI ordering.** Not applicable.
