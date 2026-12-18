## 1. Release build

- [x] 1.1 Stage the manifest with the versioned GitHub URLs and preserve the requested prerelease flag.
- [x] 1.2 Fail the pack command on compilation errors and gate release upload on validation of the staged manifest, ZIP and all declared compendiums.
- [x] 1.3 Set version 14.2.1 and document the installation and combat fixes.

## 2. Unit Tests

- [x] 2.1 Run the existing Jest suite and repository lint checks.

## 3. E2E Tests

- [x] 3.1 Build the candidate in an isolated checkout with a tracked `tmp/` directory, and inspect its released manifest and ZIP compendiums.
- [x] 3.2 Confirm the artifact gate rejects the original faulty download URL, a mismatched embedded manifest and a missing pack.

The local 14.2.1 release build used the workflow's staging command. Both manifests were byte-identical and pointed to the versioned release assets. The Foundry CLI decoded 2,016 documents from the 15 compendiums in the ZIP. The verification step rejected the published 14.2.0 URLs, a differing manifest and a missing LevelDB table. Malformed source JSON caused the pack command to exit with status 1. All 1,585 Jest tests and the lint checks passed.
