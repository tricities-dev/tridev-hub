# TriDev Hub — org standards

This file is the shared brain for the TriDev modular monolith. It is loaded into context for any
Claude Code session started at the root, and it applies *across every submodule* in `projects/`.

## What this repo is

`tridev-hub` is a **git-submodule modular monolith**. Each entry in `projects/` is a standalone
repository with its own history, CI, language, and deploy target. The root composes them so the
whole org can be cloned, searched, and queried as one workspace.

- **Never** commit changes to a submodule's files from the hub and expect them to persist in the
  submodule. To change a project, work inside `projects/<name>/`, commit there, push that repo,
  then commit the updated submodule pointer in the hub.
- The hub pins each submodule to a commit. Bumping a pointer is an intentional, reviewable act.

## Working across submodules

- Treat each `projects/<name>/` as independent: respect its own language, lint, and test setup.
- Cross-project tooling (queries, aggregations, dashboards) lives at the **root** — in `scripts/`
  or `.claude/skills/` — not inside any one submodule.
- Prefer reading a project's source over hardcoding facts about it. If `tridev-pulse` needs the
  Discord bot's commands, it reads `projects/vertex/src/commands/`, it does not memorize them.

## Data & resilience

- External data sources (e.g. the Meetup scraper) can be down. Cross-project tools must **degrade
  gracefully**: try live, fall back to committed seed data in `data/`, and clearly label which one
  was used. Never let a dead dependency hard-fail a demo.

## Conventions

- Markdown links use repo-relative paths so they're clickable.
- Skills live in `.claude/skills/<name>/SKILL.md` with YAML frontmatter (`name`, `description`).
- Keep root tooling dependency-light: plain Node ESM scripts, no build step.
