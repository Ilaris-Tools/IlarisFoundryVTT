# Ilaris Code Review Workflow

Use this guide for a requested review of a branch, pull request, or OpenSpec implementation. [`AGENTS.md`](../AGENTS.md) remains authoritative for the Reviewer role, gate decisions, test integrity, and repository workflow. Use the verdict format in [HANDOFFS_AND_STANDARDS.md](HANDOFFS_AND_STANDARDS.md). Review without editing the implementation or tests unless the user also asks for fixes. Disclose when reviewing your own work; a self-review is not an independent review.

## Establish the boundary

- Reconstruct intended behavior from the request, applicable OpenSpec delta and main specs, and relevant documentation. The implementation is evidence, not the definition of intended behavior.
- For a branch review, use the base named by the user; otherwise use `develop` when available. Inspect the merge-base diff plus relevant staged, unstaged, and untracked work. State exactly which revision and working-tree state were reviewed. For a PR or single change, use its actual base and scope.
- Read surrounding callers and implementations where a changed contract could affect sheets, rolls, Active Effects, compendiums, settings, or persisted documents. Verify consequential Foundry v14 API assumptions against official documentation.

## Assess material risk

- Look for incorrect behavior, data loss, security issues, regressions, missing migration or user communication, and gaps between requirements and implementation. For UI or persistent Foundry behavior, examine runtime evidence and perform or request a fresh check when existing evidence cannot resolve a material risk.
- Challenge every change to an **existing test**: compare old and new assertions with the code change and intended behavior. Determine whether the contract intentionally changed or the old test was wrong, rather than accepting a change made merely to turn the suite green. Flag deleted, skipped, weakened, blindly updated, order-dependent, or heavily mocked regression coverage when it hides required behavior. Green results alone do not settle this question.
- Check whether the implementation sensibly extends existing helpers, editors, data models, or processors. Report duplicated or parallel code only when reuse would reduce a concrete correctness or maintenance risk; a new module can be appropriate.
- Consider missing tests and documentation according to risk. Do not demand tests that merely mirror the implementation. Exclude optional polish, naming, formatting, and speculative edge cases from findings.

## Report a verdict

- Put material findings first, ordered by severity. Each finding needs a precise file and line, the observable failure or credible risk, evidence from the intended contract or surrounding code, and an actionable remedy. Distinguish verified defects from unverified risks.
- Give exactly one gate decision: `PASS`, `PASS_WITH_NOTES`, or `BLOCK`. Use `BLOCK` only for a high-confidence functional, security, data-integrity, or regression issue. If there are no material findings, say so plainly.
- Summarize changes to existing tests and whether their justification holds. Note consequential reuse opportunities or state that none were found. Report commands and runtime checks actually performed, their results, and meaningful verification gaps. Never imply that an unrun check passed.
- Keep the review focused on release-relevant issues. Do not add nitpicks to fill a verdict table.
