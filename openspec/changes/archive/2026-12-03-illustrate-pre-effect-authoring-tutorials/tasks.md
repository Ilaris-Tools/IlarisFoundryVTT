## 1. Prerequisite and source audit

- [x] 1.1 Begin implementation only after the manual beta review list is complete, unless the user explicitly changes that priority. The user explicitly requested implementation before the remaining review work.
- [x] 1.2 Verify the current authoring UI, supported automation, manual boundaries, and existing beta guidance; select representative working examples.
- [x] 1.3 Check the relevant Foundry VTT v14 Item, Actor, JournalEntry and JournalEntryPage APIs and the community wiki for existing helpers before changing integration or capture tooling.

## 2. Illustrated tutorials

- [x] 2.1 Extend the existing German beta guide with end-to-end walkthroughs for immediate damage, a timed actor modifier, and a resistance-dependent effect, including applying and observing each result.
- [x] 2.2 Capture the actual current interface in an isolated test world and annotate instructional screenshots with legible boxes, arrows, and numbered callouts; retain editable annotation sources or reproducible instructions.
- [x] 2.3 Add matching explanatory text, descriptive alt text, practical tips, and accurate guidance on remaining manual mechanics and house-rule limitations.
- [x] 2.4 Link the tutorials from the existing documentation navigation and beta guidance without duplicating the automation coverage catalogue.

## 3. In-game quick reference

- [x] 3.1 Update the existing German quick-reference journal source with discoverable tutorial links and current supported and manual boundaries, retaining the other documented modifier rules.
- [x] 3.2 Run `npm run pack-all` after changing compendium source data; use the Foundry lifecycle helper to restart the isolated world before runtime verification. The pack was built in the isolated system copy to preserve other local pack files.

## 4. Unit and source-data tests

- [x] 4.1 Update or add focused checks where needed for the changed quick-reference source and links; investigate existing test failures rather than weakening regression coverage.

## 5. Runtime and visual verification

- [x] 5.1 In an isolated Foundry world, follow each tutorial from authoring through casting and verify that its screenshots, annotations, instructions and actual results agree.
- [x] 5.2 Verify the bundled journal and tutorial links in Foundry, including readable screenshots and accessible text; capture fresh evidence for the changed interface. The external documentation URL is expected to become available when the documentation is deployed.
- [x] 5.3 Run relevant existing E2E coverage and add a focused regression test only if existing coverage does not exercise a necessary changed behavior. Existing E2E-027 passed all 15 cases; the tutorial exercises and journal read use dedicated visible-flow coverage.

## 6. Final validation

- [x] 6.1 Run `npm install`, the relevant documentation and link checks, `npm test`, and `npm run lint`; investigate failures and record the results.
- [x] 6.2 Review the tutorial against the current beta coverage catalogue and document any remaining limitations or verification gaps.

## 7. Persistent Zone walkthrough

- [x] 7.1 Add illustrated German instructions for the editable Pandämonium profile, including authoring, a successful cast, movement resistance, and the remaining GM action.
- [x] 7.2 Verify against Foundry API docs (v14). Capture the current Item editor in an isolated Foundry world. Reuse the verified Pandämonium scene result and preserve raw captures and annotation coordinates.
- [x] 7.3 Check the new links, alt text and callout placement. Record the runtime evidence and any separately observed UI mismatch.

## 8. In-game illustrated tutorial

- [x] 8.1 Verify against Foundry API docs (v14). Add the four exercises with stable IDs and local images, retain the original pages, and document regeneration from the web tutorial.
- [x] 8.2 Review the screenshots against the text. Correct misaligned callouts and regenerate the changed image from its raw recording.
- [x] 8.3 Run `npm run pack-all` in the isolated copy. Verify every exercise and its images in the packed Foundry journal and check the existing reference content.
