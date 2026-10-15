---
name: ilaris-code-review
description: Review an Ilaris branch, PR, or OpenSpec implementation for material defects, test integrity, and useful reuse of existing code. Use for an explicit code-review request, not routine implementation.
---

# Ilaris Code Review

Review as the repository's Reviewer. Follow [`AGENTS.md`](../../../AGENTS.md) for the authoritative workflow and gate rules; use the verdict format in [`.agents/HANDOFFS_AND_STANDARDS.md`](../../../.agents/HANDOFFS_AND_STANDARDS.md). Do not edit the reviewed implementation or its tests during a review unless the user also asks for fixes. State whether this is a review of your own work; do not call a self-review independent.

## Establish the review boundary

- Reconstruct the user's requested behavior from the request, applicable OpenSpec delta and main specs, and relevant documentation. Treat the implementation as evidence, not as the definition of intended behavior.
- For a branch review, compare against the user-specified base; otherwise use `develop` when available. Inspect the merge-base diff and relevant staged, unstaged, and untracked work. Say exactly which revision and working-tree state were reviewed. For a PR or single change, use its actual base and scope.
- Read surrounding implementations and callers where a changed contract could affect sheets, rolls, Active Effects, compendiums, settings, or persisted documents. Verify consequential Foundry v14 API assumptions against official documentation.

## Review by risk

- Look for incorrect behavior, data loss, security issues, regressions, missing migration or user communication, and gaps between OpenSpec requirements and implementation. Examine runtime evidence when UI or persistent Foundry behavior changes; use `$foundry-runtime-verification` when a fresh runtime check is warranted.
- Challenge every change to an **existing test**: compare the old assertion, new assertion, code change, and intended behavior. Check whether the test was changed because the contract intentionally changed or was incorrect, or merely to make the suite green. Flag deleted, skipped, weakened, blindly updated, order-dependent, or heavily mocked regression coverage when it hides required behavior. Green results alone do not settle this question.
- Check whether the implementation sensibly extends existing helpers, editors, data models, or processors. Report duplicated or parallel code only when reuse would reduce a concrete correctness or maintenance risk; adding a new module can be the right choice.
- Consider missing tests and documentation according to risk. Do not demand tests that merely mirror the implementation, and do not turn optional polish, naming, formatting, or speculative edge cases into findings.

## Report

- Put material findings first, ordered by severity. Each finding needs a precise file and line, the observable failure or credible risk, evidence from the intended contract or surrounding code, and an actionable remedy. Distinguish verified defects from unverified risks.
- Give exactly one gate decision: `PASS`, `PASS_WITH_NOTES`, or `BLOCK`. Use `BLOCK` only for a high-confidence functional, security, data-integrity, or regression issue, as `AGENTS.md` requires. If there are no material findings, say so plainly.
- Summarize how existing tests changed and whether their justification holds; note consequential reuse opportunities or state that none were found. Report the commands and runtime checks actually performed, their results, and any meaningful verification gap. Never imply that an unrun check passed.
- Keep the review focused on release-relevant issues. Do not add low-value nitpicks to fill a verdict table.
