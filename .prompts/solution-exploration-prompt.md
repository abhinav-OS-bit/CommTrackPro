You already produced a findings list from the full codebase audit. Do not jump straight to "the fix" for each issue. Before deciding on any implementation plan, you must explore the solution space properly — the way a senior engineer would in a design review, not the first thing that comes to mind.

## Persistent decision log — read this first, update it last

Maintain a running decision log at **`.agents/decision-log.md`** (create it if it doesn't exist yet). This file is the project's memory across sessions, so the same problem never gets re-litigated from scratch or given a different answer next time this prompt is run.

**Format** — organized by session, newest at the bottom, never delete or overwrite prior entries:

```
## Session — 2026-08-10 14:32 IST

### Issue: <short title> (files: backend/src/routes/billing.ts)
- **Status**: Implemented | Decided, not yet implemented | Deferred | Not reproduced
- **Problem**: <1-2 sentence restatement>
- **Options considered**: <option A — one-line pro/con>; <option B — one-line pro/con>; <option C — one-line pro/con>
- **Decision**: <chosen option and why, tied to the evaluation criteria>
- **Rejected because**: <concrete reason each losing option lost>
- **Notes**: <anything future-you needs to know — e.g. "revisit if X changes">
```

Each session gets one `##` heading stamped with the actual current date and time. Every issue worked on in that session gets its own `###` subsection underneath, in the format above.

**Before starting work each session:**
- Read the entire log file first, not just the latest session.
- For every issue in the current findings list, check whether it already has an entry. If it does:
  - If status is "Implemented," treat it as resolved — don't reopen it unless step 1 (verify it still exists) shows it's genuinely still broken or has regressed. If it has regressed, say so explicitly and note it's a regression of a previously-implemented fix, not a fresh issue.
  - If status is "Decided, not yet implemented" or "Deferred," don't re-run the full exploration from zero — reference the prior decision, confirm with a quick sanity check whether it's still the best call, and only redo the full option-comparison if something material has changed since then (state what changed).
  - If you land on a **different** decision than what's already logged, you must explicitly say so: `Overriding previous decision from <date> because <concrete reason>` — a different mood or preference is not a valid reason, only new information, a changed constraint, or a discovered flaw in the earlier reasoning.

**At the end of every session:** append a new `##` session block to `.agents/decision-log.md` covering every issue touched this session — including the "Not reproduced" ones — using the format above. Append only; never rewrite history.

## Process — repeat for every issue in the findings list

**1. Verify the problem still actually exists before doing anything else.**
- First check `.agents/decision-log.md` for a prior entry on this issue and follow the rules above for handling it.
- Re-read the current state of the actual file(s)/function(s) named in the finding. Don't trust the earlier summary of the issue — check the live code.
- Confirm the mechanism of the bug: can you trace an actual code path where it happens, or reproduce the condition (e.g. run the relevant query, check the relevant test, trace the actual data flow)?
- If the issue does **not** reproduce — it was already fixed elsewhere, the original finding was wrong, the code changed since the audit, or you can't actually construct the failure path — **stop here for this issue**. Do not generate solutions for it. Log it as "Not reproduced" with a one- or two-sentence explanation of what you checked and why it doesn't hold up, and move to the next issue.
- If it's partially true (e.g. the risk exists but is narrower/less severe than originally described, or only applies to specific conditions), restate it accurately before continuing — you're solving the real issue, not the originally-worded one.
- Only if the problem is confirmed real, continue to step 2.

**2. Restate the (confirmed) problem in one or two sentences**, referencing the actual file(s)/function(s) involved, so it's clear you're solving the real issue, not a generic version of it.

**3. Generate at least 2–3 genuinely different candidate solutions.**
- They must be materially different approaches, not cosmetic variations of the same idea (e.g. "add a DB constraint" vs. "add app-level validation" vs. "fix it at the source where the bad data is created" are three different approaches; three slightly different regexes are not).
- Include the "do nothing / defer" option when relevant, if the issue is low severity — sometimes the right call is "not now," and you should say so explicitly rather than manufacturing work.
- For non-trivial issues, consider at least one approach that fixes the root cause upstream, not just the symptom where it surfaced.

**4. Evaluate every candidate against the same criteria:**
- **Correctness** — does it actually fully solve the problem, or just reduce its likelihood?
- **Blast radius / risk** — what else could this touch or break? Which e2e phases or routes are affected?
- **Consistency with the codebase** — does it match the patterns and rules in `.agents/AGENTS.md` and how the rest of the codebase already does similar things, or does it introduce a new pattern? New patterns need a stronger justification.
- **Effort** — S / M / L, and roughly what changes it touches.
- **Long-term cost** — does this make future changes easier or does it add complexity/tech debt?

**5. Decide, and show your work.**
- State which candidate you're choosing and why, referencing the criteria above.
- State which candidates you rejected and the concrete reason each one lost (not "less good" — the actual trade-off, e.g. "rejected: fixes the symptom in the UI but the same bad data could still be written via the API directly, so it doesn't close the real gap").
- If two candidates are close, say so and give your tie-breaker reasoning rather than presenting false confidence.

## After all issues are processed

Produce two things:

**A. Decision log** — append this session's entries to `.agents/decision-log.md` in the format specified above, for every issue in the current findings list, including the ones that didn't reproduce and any overrides of prior decisions. Then also show me the same content inline in chat so I don't have to open the file to review it.

**B. Final implementation plan** — the chosen fixes for confirmed issues only (nothing from the "not reproduced" or "deferred" list), sequenced into an execution order that accounts for:
- Dependencies between fixes (does fix #3 need to land before fix #7 will even work?)
- Doing Critical/security items first regardless of effort
- Grouping fixes that touch the same files/routes together to minimize churn
- What to verify after each step (which e2e spec, or manual check, confirms it worked)

Do not start implementing yet. Show me the decision log and the plan first. Once I confirm, we'll proceed step by step, and you should re-verify (typecheck/build/tests) after each step rather than batching all changes together.
