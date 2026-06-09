---
name: tridev-pulse
description: Cross-submodule query for the TriDev modular monolith. Use when asked "what's happening at TriDev?", for a status/pulse across all projects, or to summarize the org's next event, Discord bot capabilities, and site — reading live across the meetup-scrapper, vertex, and events-site submodules.
---

# TriDev Pulse

Answer **"what's happening at TriDev right now?"** by querying *across* the submodules in
`projects/`. This is the cross-submodule query that demonstrates the modular monolith: one
question, answered from three independently deployed projects in three languages.

Do not memorize facts about the projects — **read them live** each time, so the answer reflects
the currently checked-out submodule commits.

## Steps

1. **Next event** (from `meetup-scrapper`, with fallback)
   Run the resilient fetcher and note which source it used:
   ```bash
   node scripts/next-event.mjs
   ```
   Or call `getNextEvent()` from `scripts/next-event.mjs` if you need the structured object.
   Always tell the user whether the data was **live** or **seed fallback** — never present seed
   data as live (see [CLAUDE.md](../../../CLAUDE.md)).

2. **Discord bot capabilities** (from `vertex`)
   List the bot's registered commands by reading the source, not from memory:
   ```bash
   ls projects/vertex/src/commands
   ```
   Read the command modules (e.g. `ping.rs`, `speak.rs`, `help.rs`) and the `#[commands(...)]`
   group in `projects/vertex/src/main.rs` to report what the community's bot can do.

3. **Community site** (from `events-site`, if present)
   If `projects/events-site/` exists, read its homepage source to report what the public site
   currently surfaces. If it's not yet a submodule, say so and skip.

4. **Synthesize**
   Produce a short "TriDev Pulse" briefing:
   - the next meetup (name, date, location) + a `● live` / `○ seed` source tag
   - what the Discord bot can do (command list)
   - what the site shows (if available)
   Keep it tight — a few lines per project. End by noting this spanned N independently deployed
   submodules across {TypeScript, Rust, Svelte}.

## Notes

- This skill is **root-only** tooling. It reads submodules; it never commits into them.
- If a submodule is uninitialized, run `git submodule update --init --recursive` first.
