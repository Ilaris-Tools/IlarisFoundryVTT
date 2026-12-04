# Runtime Verification: align-pre-effect-beta-entry-points

- **Scope** — runtime-relevant
- **Status** — complete
- **World** — isolated copies of `ilaris-e2e-world-v14363-r1`
- **Servers** — `127.0.0.1:30153` (Ilaris 14.2.0) and `127.0.0.1:30154` (Ilaris 14.3.0)
- **Source** — working tree with the release version overridden only in each isolated system copy

## Preconditions and baseline

- GM and standard player with access to the bundled **Guides & Tutorials** journal pack. Production world and system version are outside the test.
- Generate 14.2 and 14.3 artifacts separately. The 14.3 fixture includes a release heading with no breaking-change block so the historical 14.2 announcement reference has to survive release generation.
- Pack and restart the isolated instances with the lifecycle helper after repairing the guide and two page IDs. Foundry's validation reported the old shorter IDs as invalid and did not produce document IDs in the rendered links.
- Verified the documented v14 DialogV2, TextEditor, JournalEntry, ChatMessage, ClientSettings, activeGM, version comparison, and ready APIs. The community wiki returned no readable content.

## UI acceptance contract

In the 14.2 dialog, the character update, house-rule, and beta guidance appear before the native journal link. The **Verstanden** footer remains visible and available after opening the journal. In public chat, the named link opens the same journal for a standard player. Default E2E theme is sufficient because the change does not style the interface.

## Cases

| Case  | Expected visible behavior                                                                                                                                                            | Status |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| RV-01 | A player opens the current bundled journal from the 14.2 upgrade dialog and can acknowledge the dialog afterward.                                                                    | pass   |
| RV-02 | A GM startup creates a single public 14.2 beta post; a standard player opens its journal link. Reload preserves the same message.                                                    | pass   |
| RV-03 | A 14.3 installation with no beta delivery marker and prior client acknowledgement 14.1 posts the journal through the same startup path even without a current breaking-change block. | pass   |
| RV-04 | Existing major-release posting, changelog scrolling, packed journal illustrations, and creature permission link stay functional.                                                     | pass   |

Database inspection and setting changes in Playwright are limited to setup, corroboration, and cleanup. Link and acknowledgement interactions use visible controls.

## Evidence and teardown

- Ilaris 14.2.0: six Playwright cases passed in `.tmp/beta-entry-valid-ids-14.2/`. The `beta-upgrade-journal-link.png` screenshot shows the native link below the scrollable guidance and **Verstanden** in the footer.
- Ilaris 14.3.0: the skipped-release case passed in `.tmp/beta-entry-valid-ids-14.3/`. The `beta-journal-from-chat.png` screenshot shows the viewer's open journal and the public chat post. Reload preserved the original message ID.
- The test-owned beta messages were deleted by ID, and the world marker and dialog acknowledgement used by the new tests were restored. The v14.3 fixture deliberately has no current dialog template. Its exact expected HTTP 404 and the shared baseline diagnostic classification were the only diagnostic exceptions in the new tests.
- 1,569 unit tests, ESLint, and strict OpenSpec validation passed. The regular MkDocs build produced the guide route. A comparison of strict MkDocs output with the original branch found the same 68 warnings, with no changed warning lines.

## Major-release import guide follow-up

The character and house-rule guides and their overview pages had invalid short IDs. Each now uses a valid 16-character ID. The matching HTML templates, the v14.0 changelog references, the generated major-release metadata, and the fallback links use those IDs. New announcements store native UUID references for Foundry to resolve during chat rendering.

With the packs rebuilt in the isolated 14.2 installation, both E2E-032 cases passed. A standard player clicked the two links in a newly posted major-release announcement and read the appropriate overview in each journal. Reload preserved one announcement. The test removed only its own major-release message and restored the marker. The full unit suite passed with 1,570 tests, and ESLint and strict OpenSpec validation passed.
