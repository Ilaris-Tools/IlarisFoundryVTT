# Runtime Verification: fix-concentration-disturbance-wound-threshold

**Scope:** `runtime-relevant`
**Status:** `passed-with-notes`
**World:** Private isolated clone of `ilaris-e2e-world-v14363-r1`
**Server:** `http://127.0.0.1:30005`
**Source revision:** working tree

## Applicability

Damage may open a visible Willenskraft dialog and a failed roll may detonate an Ignisphaero. Required runtime coverage is RV-01 and RV-02 through E2E-051. RV-03 has supporting unit evidence; RV-04 was assessed by code review and was not browser-tested. Execution used a private isolated clone; the user's world was untouched.

## Traceability

| Case  | Requirement scenario / task                                 | Player-visible behavior                                                                 |
| ----- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| RV-01 | Combat / Subthreshold damage does not disturb concentration | A subthreshold hit opens no Willenskraft dialog.                                        |
| RV-02 | Combat / One inflicted wound requests one disturbance check | A one-wound hit opens one dialog; a failed check detonates the sphere once.             |
| RV-03 | Combat / Distinct damage applications remain independent    | Distinct qualifying hits can each produce their own check.                              |
| RV-04 | Combat / same event delivery deduplication                  | Replaying the same owner-routed event ID does not create a second dialog or detonation. |

## Preconditions and baseline

- **World / user / scene:** Private isolated clone, port 30005; GM browser.
- **Actors, items, packs, and settings:** Existing Ignisphaero E2E fixture and Willenskraft caster.
- **Baseline IDs/state to restore:** Use E2E-051's recorded created IDs and `finally` cleanup.
- **Restart action:** Restarted the isolated Foundry instance before E2E.
- **Foundry v14 API / wiki references consulted:** [`Actor#update`](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html#update); no new API helpers used.

## UI acceptance contract

Not applicable; this change does not alter the dialog's layout or presentation.

## Cases

### RV-01 — Subthreshold hit does not open concentration dialog

- **Trace:** Combat / Subthreshold damage does not disturb concentration; task 3.1.
- **Status:** `passed`
- **Fixture/setup:** E2E-051 caster with an active Ignisphaero sphere.
- **Visible player path:** E2E-051 injected damage at the low-level damage boundary with `page.evaluate`.
- **Expected visible result:** No Willenskraft dialog appears.
- **Visual assertion:** not applicable.
- **State corroboration:** Sphere and concentration artifacts remain; no concentration roll is posted.
- **`page.evaluate` use:** Used for unavoidable low-level damage injection; dialog observation remained browser-visible.
- **Console/page errors:** Combined targeted Playwright run passed 8/8; no reported failure.
- **Evidence:** Existing concentration dialog IDs were recorded before the hit; damage equal to WS added no dialog.
- **Cleanup:** Existing E2E-051 teardown.
- **Result / unverified boundary:** Passed. The low-level damage injection is not a player-visible damage workflow.

### RV-02 — One-wound hit opens one check and detonates once on failure

- **Trace:** Combat / One inflicted wound requests one disturbance check; task 3.1.
- **Status:** `passed`
- **Fixture/setup:** Active Ignisphaero sphere and caster in E2E-051.
- **Visible player path:** E2E-051 injected damage at the low-level damage boundary; observed the Willenskraft dialog and submitted a failing roll through the visible dialog.
- **Expected visible result:** One dialog and one detonation.
- **Visual assertion:** not applicable.
- **State corroboration:** Exactly one explosion damage message; linked sphere artifacts removed once.
- **`page.evaluate` use:** Used for unavoidable low-level damage injection; the central roll action used the visible dialog.
- **Console/page errors:** Combined targeted Playwright run passed 8/8; no reported failure.
- **Evidence:** Damage equal to WS+1 added exactly one wound and one new dialog; the failed visible roll produced one explosion message.
- **Cleanup:** Existing E2E-051 teardown.
- **Result / unverified boundary:** Passed. The low-level damage injection is not a player-visible damage workflow.

### RV-03 — Distinct qualifying hits remain independent

- **Trace:** Combat / Distinct damage applications remain independent; task 3.1.
- **Status:** `not-run` (optional browser coverage; supporting unit evidence available)
- **Fixture/setup:** E2E-051 caster with concentration active between separate hits.
- **Visible player path:** Deliver two distinct qualifying damage events and observe checks for each while concentration remains active.
- **Expected visible result:** A distinct eligible hit is not suppressed by a prior event.
- **Visual assertion:** not applicable.
- **State corroboration:** Distinct event IDs are processed independently.
- **`page.evaluate` use:** Existing fixture setup and state inspection only.
- **Console/page errors:** Not run.
- **Evidence:** Focused unit coverage verifies two independent qualifying damage applications each request a check. This case was not browser-tested.
- **Cleanup:** Existing E2E-051 teardown.
- **Result / unverified boundary:** Optional runtime case not run; unit-level behavior is covered.

### RV-04 — Repeated delivery of one event is handled once

- **Trace:** Combat / same event delivery deduplication; task 3.1.
- **Status:** `not-run` (optional browser coverage; code review only)
- **Fixture/setup:** Owner-routed damage target and one recorded event ID.
- **Visible player path:** Replay delivery of that same event ID through the existing owner-routed damage path.
- **Expected visible result:** One prompt and no duplicate detonation.
- **Visual assertion:** not applicable.
- **State corroboration:** The existing processed-event set rejects duplicate delivery before damage application.
- **`page.evaluate` use:** Existing test fixture setup and state inspection only.
- **Console/page errors:** Not run.
- **Evidence:** Code review found owner-event deduplication unchanged. This case was not browser-tested.
- **Cleanup:** Existing E2E-051 teardown.
- **Result / unverified boundary:** Optional runtime case not run; no runtime evidence is claimed.

## Teardown record

- **Created IDs removed:** E2E-051 cleanup ran in the private clone and removed recorded created IDs.
- **Settings, targets, documents, chat, map objects, and effects restored:** E2E-051 cleanup ran in the private clone.
- **Termination/failure cleanup verified:** E2E-051 teardown completed.

## Manual confirmation

| Tester       | Verified behavior          | Result   | Remaining automated or unverified boundary |
| ------------ | -------------------------- | -------- | ------------------------------------------ |
| Parent agent | RV-01 and RV-02 in E2E-051 | `passed` | RV-03 and RV-04 were not browser-tested.   |

## Final assessment

- **Passed cases:** RV-01 and RV-02.
- **Failed / blocked / not-run cases:** None failed or blocked; optional browser cases RV-03 and RV-04 not run.
- **Unexpected console diagnostics and disposition:** No failure reported by the combined targeted Playwright run (8/8 passed).
- **Runtime validation conclusion:** Required threshold and failed-roll behavior passed in the isolated clone. RV-03 has unit evidence and RV-04 code-review evidence only; neither is claimed as runtime-tested.
