## Context

The 14.2.0 release log reports `tmp: Is a directory`. The shipped manifest and archive manifest both reference the source ZIP, which contains no compiled tables. The release ZIP has 15 built packs. [14.2.0 workflow run](https://github.com/Ilaris-Tools/IlarisFoundryVTT/actions/runs/47393134224)

## Goals and Scope

- Keep the existing Foundry CLI build, release staging allowlist, and ZIP process.
- Generate the standalone manifest at its final staging path and archive that same file. Give the release job an explicit verification step before tagging and uploading.
- Prepare version 14.2.1 on the branch that already contains the combat follow-ups.

## Decisions

- Generate the staged manifest directly with `jq -e`, using the expected GitHub release URLs from the repository and release tag. The staged directory is recreated from an Actions checkout, and a failed write terminates the step.
- Use PowerShell and the .NET ZIP API to read the two output artifacts. PowerShell ships on the GitHub-hosted Ubuntu runner and allows the same check on Windows. The verifier checks the two exact URLs, byte equality of the manifest inside the ZIP, and each declared pack's LevelDB pointer, database manifest, and nonempty table. [Runner software](https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2404-Readme.md)
- Keep the tracked manifest valid for installations following the old raw main URL. The workflow sets the release URLs for each tag, including development prereleases.
- Allow pack cleanup to finish while recording a nonzero process status if compilation errors occur. The release verification provides a separate check on what actually went into the ZIP.

## API Surface

The [Foundry system manifest](https://foundryvtt.com/article/system-development/) fields and the existing [Foundry CLI](https://github.com/foundryvtt/foundryvtt-cli) pack compiler are used. There are no Foundry classes, hooks, or `foundry.utils.*` changes. The workflow keeps the existing Foundry package publication step.

## Testing Strategy

Build a package from an isolated checkout with the tracked `tmp/` directory, verify both output artifacts, and confirm the gate rejects the original source-download manifest, mismatched manifests, and an archive missing a packed compendium. Run the existing test and lint checks. No Foundry world is required for archive validation.

## Migration and Rollback

There is no world data migration. The patch version gives affected installations an update path. A packaging failure stops before publishing and can be corrected by rebuilding the candidate.
