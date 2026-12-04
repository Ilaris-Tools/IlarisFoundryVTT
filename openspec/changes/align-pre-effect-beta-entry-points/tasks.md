## 1. Release sources and API verification

- [x] 1.1 Run `npm install`. Verify against Foundry API docs (v14) for DialogV2, TextEditor enrichment and link activation, the existing ready hook, and JournalEntry. Check foundryvtt.wiki for relevant foundry.utils.\* helpers.
- [x] 1.2 Confirm the menu labels, journal UUID, default journal access, and available guide links against the manifest, journal source, and current documentation.
- [x] 1.3 Coordinate the planned v14.2 version bump with the changelog. Reuse the v14.2 tutorial declaration for the journal link after the beta guidance and for durable chat metadata retained in later builds. Run `npm run generate-breaking-changes`.
- [x] 1.4 Verify against Foundry API docs (v14) for ChatMessage, ClientSettings, Users.activeGM and version comparison. Reuse the existing startup/enrichment flow for the one-time beta chat message. Keep the delivery marker independent of major announcements and client acknowledgement.

## 2. Documentation and community material

- [x] 2.1 Update the current changelog, guide, documentation home, MkDocs navigation, and README to use the current Foundry path wherever they describe it and expose the web guide directly where required.
- [x] 2.2 Verify the Pandämonium example against the existing runtime/tutorial evidence. Prepare one German Forum and Discord draft with the upgrade and house-rule steps, example, beta limits, and working feedback link.
- [x] 2.3 Record the existing playlist and the dependency on documented final-cut/gameplay acceptance and public asset rights in `create-pre-effect-beta-showcase`. Record publication as pending while any dependency remains open.
- [x] 2.4 Run the strict documentation build and verify links. Check the deployed guide URL before external sharing. The strict baseline and current build report the same 68 warnings; the regular build and guide route pass. Public URL validation belongs to outward publication.

## 3. Unit Tests

- [x] 3.1 Extend `utils/_spec_/generate-breaking-changes.spec.js` for the hidden minor-release tutorial declaration, generated UUID link, remaining upgrade content, legacy major metadata, and import behavior.
- [x] 3.2 Run `npm test` and `npm run lint`. Inspect any existing test failure against intended behavior before changing expectations.
- [x] 3.3 Cover v14.3 metadata generation when no current breaking-change block exists. In the changelog notification and settings unit suites, cover the version boundary, world-scope marker, skipped release, active GM selection, failed creation and deduplication including a failed settings write.

## 4. E2E Tests

- [x] 4.0 Verify against Foundry API docs (v14) and the running document model. Normalize the unreleased guide and two invalid page IDs to 16 characters, update the existing references and run `npm run pack-all` in the isolated systems before E2E.

- [x] 4.1 Restart the isolated Foundry v14 baseline with the lifecycle helper. Extend E2E-033 for the real generated v14.2 journal link and normal GM/player journal access. Assert that clicking opens the packed journal with a visible exercise. Retain the scrolling and acknowledgement checks.
- [x] 4.2 Extend E2E-032 for the one-time public chat announcement at v14.2, a direct v14.1 to v14.3 update, link interaction and no repeat on reload or subsequent update. Preserve the existing major-release chat check. Record the runtime evidence and restore test-owned state.
- [x] 4.3 Verify the v14.0 import guide IDs against Foundry v14 JournalEntry and JournalEntryPage validation. Update the linked IDs and template filenames, run `npm run pack-all`, and click both existing Major-release tutorial links as a player. Preserve the existing deduplication check.
