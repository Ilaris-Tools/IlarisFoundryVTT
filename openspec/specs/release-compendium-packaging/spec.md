## Purpose

Ensure release archives contain usable compendiums and matching manifests.

## Requirements

### Requirement: Release manifest installs the built ZIP

The release workflow SHALL stage a [Foundry manifest](https://foundryvtt.com/article/system-development/) whose download is the built ZIP for the selected tag. It SHALL archive the exact staged manifest and retain the selected prerelease status.

#### Scenario: Repository contains a tmp directory

- **WHEN** a release is packaged from a checkout containing a tracked `tmp/` directory
- **THEN** the staged and archived manifests SHALL agree
- **AND** their manifest and download URLs SHALL point to the named release assets for the selected tag

### Requirement: Verify compendium data before publishing

The workflow SHALL gate tagging and uploading on successful pack compilation and verification of the staged manifest and archive.

#### Scenario: Declared pack is missing from the built ZIP

- **WHEN** the archive omits a usable LevelDB manifest or any nonempty table for a declared pack
- **THEN** the verification SHALL fail before tagging or uploading

#### Scenario: Manifest points to the source archive or differs inside the ZIP

- **WHEN** the manifest advertises a different archive or the embedded manifest differs from the standalone artifact
- **THEN** verification SHALL fail before tagging or uploading
