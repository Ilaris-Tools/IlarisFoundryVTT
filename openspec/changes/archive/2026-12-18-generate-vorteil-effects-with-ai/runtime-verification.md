# Runtime Verification: generate-vorteil-effects-with-ai

**Scope:** runtime-relevant

**Status:** pass

**World:** isolated copy of ilaris-e2e-world-v14363-r1

**Server:** http://127.0.0.1:30158

## Applicability and UI contract

The Vorteil sheet adds a generator after the description and before effects, followed by a review of supported and manual rules and acceptance controls. Existing effects remain visible. Use a mocked provider at the network boundary and inspect the existing theme.

## Cases

| Case  | Requirement                                                                 | Status |
| ----- | --------------------------------------------------------------------------- | ------ |
| RV-01 | GM generates and reviews a situational Vorteil, then a player rolls with it | pass   |
| RV-02 | Cancel and selective acceptance preserve existing effects                   | pass   |
| RV-03 | Unknown situations and unsupported rules are disclosed                      | pass   |
| RV-04 | Illustrated journal exercise and images render correctly                    | pass   |

## Preconditions and cleanup

Use the isolated published baseline world. Restore client AI settings and remove only created IDs. Record actual network mocks, screenshots and console diagnostics. Never use live API credentials in test fixtures.

The deterministic E2E case uses a mocked HTTPS provider, verifies the player roll and restores its actor and settings. The packaged tutorial journal test opens both exercise pages and verifies all image links and alt text. Evidence: `.tmp/e2e-situations-final` and `.tmp/e2e-situative-journal`. Provider failure and retry are covered by unit tests. The final four-case rerun passed under `.tmp/e2e-situations-release-verification`.

Numbered scalable callouts and captions were inspected in the packaged journal in the isolated world. The tutorial E2E checks every image and its callouts; screenshot evidence: `.tmp/e2e-situative-annotations`.
