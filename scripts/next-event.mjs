#!/usr/bin/env node
// Resilient "next TriDev event" fetch.
// Tries the live Meetup scraper worker; on any failure, falls back to committed seed data.
// Returns { source: "live" | "seed", event }. Per CLAUDE.md: degrade gracefully, label the source.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SEED_PATH = join(__dirname, "..", "data", "events.seed.json");
const LIVE_URL = "https://meetup-scrapper.mackenly.workers.dev/api/tridev/latest";
const TIMEOUT_MS = 8000;

async function readSeed() {
  return JSON.parse(await readFile(SEED_PATH, "utf8"));
}

function looksValid(event) {
  // The worker returns 200 with an error body or empty object when scraping breaks.
  return event && typeof event === "object" && typeof event.name === "string" && event.name.length > 0 && !event.error;
}

export async function getNextEvent() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    const res = await fetch(LIVE_URL, { signal: ctrl.signal, headers: { accept: "application/json" } });
    clearTimeout(timer);
    if (res.ok) {
      const text = await res.text();
      try {
        const event = JSON.parse(text);
        if (looksValid(event)) return { source: "live", event };
      } catch {
        /* non-JSON body (e.g. "Error invalid url") → fall through to seed */
      }
    }
  } catch {
    /* network error / timeout / abort → fall through to seed */
  }
  return { source: "seed", event: await readSeed() };
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  const { source, event } = await getNextEvent();
  const when = new Date(event.date);
  const banner = source === "live" ? "● live (Meetup scraper)" : "○ seed fallback (scraper unavailable)";
  console.log(`\nNext TriDev event  —  ${banner}\n`);
  console.log(`  ${event.name}`);
  console.log(`  ${when.toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" })}`);
  console.log(`  ${event.location}`);
  console.log(`  ${event.href}\n`);
}
