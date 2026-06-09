---
name: triage
description: Triage open GitHub issues across the tricities-dev organization into a single prioritized list — security issues first, then feature requests, then bugs, then everything else. Use when asked to triage issues, "what should we work on next?", for a prioritized backlog, or a cross-repo issue review of the TriDev org.
---

# Triage

Produce one **prioritized, cross-repo list** of the open issues across every repository in the
`tricities-dev` GitHub org. This is root-only org tooling (like [tridev-pulse](../tridev-pulse/SKILL.md)):
it queries GitHub live and never touches submodule files.

**Priority order:** 🔴 security → 🟡 feature requests → 🔵 bugs → ⚪ everything else.

These repos barely use labels (there is no `security` label at all), so the script classifies on
**both** labels *and* keyword signals in each issue's title/body. Labels win when present; keywords
catch the rest. Each item shows *why* it landed in its tier so you can sanity-check the heuristic.

## Steps

1. **Run the triage script.** It queries the org via `gh`, classifies, and prints the ranked list:
   ```bash
   node scripts/triage.mjs
   ```
   - Scope a single repo or change the org with env vars if asked:
     `TRIAGE_ORG=tricities-dev TRIAGE_LIMIT=200 node scripts/triage.mjs`
   - For structured data (e.g. to reshape the output), import `triage()` from
     [scripts/triage.mjs](../../../scripts/triage.mjs); it returns the sorted issue array.

2. **Handle a dead dependency gracefully.** Per [CLAUDE.md](../../../CLAUDE.md), degrade gracefully.
   If `gh` is missing or unauthenticated the script exits non-zero with a clear message — relay it
   and suggest `gh auth status`. There is no offline seed for live issues; say so rather than
   inventing a list.

3. **Synthesize a briefing.** Summarize the script output for the user:
   - Lead with the **security** tier. If it's empty, say so explicitly — "no security issues open"
     is a useful, reassuring result, not a gap.
   - Then the top feature requests and bugs, each as a clickable repo-relative-style line with the
     issue URL, repo, number, and a one-line "why this rank" (its label/keyword reason).
   - Keep it tight. Note how many repos and issues the list spanned.

## Notes

- **Verify before you escalate.** Security keyword matches (`leak`, `secret`, `injection`, …) can
  fire on innocent text. If a security-tier item looks like a false positive, read the issue and say
  so — don't alarm the user over a substring match.
- Tune signals by editing the `SECURITY` / `FEATURE` / `*_LABELS` arrays in
  [scripts/triage.mjs](../../../scripts/triage.mjs). Keep it dependency-light, plain Node ESM.
- Root-only tooling: it reads from GitHub, it never commits into a submodule.
