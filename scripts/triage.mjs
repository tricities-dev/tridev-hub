#!/usr/bin/env node
// Triage open issues across the tricities-dev GitHub org into a prioritized list.
//
// Priority order (per the /triage skill): security issues first, then feature
// requests, then bugs, then everything else. Labels are sparse on these repos
// (no "security" label exists), so we score on BOTH labels and keyword signals
// in the title/body — labels are authoritative when present, keywords catch the
// rest.
//
// Degrades gracefully (per CLAUDE.md): if `gh` is missing, unauthenticated, or
// the API call fails, we print a clear, labeled error and exit non-zero rather
// than pretending we have data.

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileP = promisify(execFile);

const ORG = process.env.TRIAGE_ORG || "tricities-dev";
const LIMIT = Number(process.env.TRIAGE_LIMIT || 200);

// --- Classification signals -------------------------------------------------

// Security wins outright. Word-boundary matched, case-insensitive.
const SECURITY = [
  "security", "vulnerab", "\\bcve\\b", "exploit", "\\bxss\\b", "\\bcsrf\\b",
  "\\bssrf\\b", "\\brce\\b", "sql injection", "injection", "auth bypass",
  "authentication bypass", "privilege escalation", "secret", "credential",
  "leak", "sensitive data", "sanitiz", "\\bxxe\\b", "deserializ", "hardcoded",
  "api key", "token leak", "unauthorized", "remote code",
];
const SECURITY_LABELS = ["security", "vulnerability", "cve", "exploit"];

// Feature requests come second.
const FEATURE = [
  "feature request", "feature:", "add support", "would be (nice|great|cool)",
  "it would be", "support for", "ability to", "please add", "implement",
  "enhancement", "new feature", "propose", "proposal", "design ",
];
const FEATURE_LABELS = ["enhancement", "feature", "feature-request", "feature request"];

const BUG_LABELS = ["bug", "defect", "regression"];

function rx(list) {
  return new RegExp(list.join("|"), "i");
}
const SECURITY_RE = rx(SECURITY);
const FEATURE_RE = rx(FEATURE);

const TIERS = {
  security: { rank: 0, tag: "🔴 SECURITY" },
  feature: { rank: 1, tag: "🟡 FEATURE" },
  bug: { rank: 2, tag: "🔵 BUG" },
  other: { rank: 3, tag: "⚪ OTHER" },
};

function classify(issue) {
  const labels = (issue.labels || []).map((l) => l.name.toLowerCase());
  const hay = `${issue.title}\n${issue.body || ""}`;
  const reasons = [];

  // 1. Security — label or keyword.
  const secLabel = labels.find((l) => SECURITY_LABELS.some((s) => l.includes(s)));
  if (secLabel) reasons.push(`label:${secLabel}`);
  const secKw = hay.match(SECURITY_RE);
  if (secKw) reasons.push(`keyword:"${secKw[0]}"`);
  if (secLabel || secKw) return { tier: "security", reasons };

  // 2. Feature request — label or keyword.
  const featLabel = labels.find((l) => FEATURE_LABELS.includes(l));
  if (featLabel) reasons.push(`label:${featLabel}`);
  const featKw = !featLabel && issue.title.match(FEATURE_RE);
  if (featKw) reasons.push(`keyword:"${featKw[0].trim()}"`);
  if (featLabel || featKw) return { tier: "feature", reasons };

  // 3. Bug.
  const bugLabel = labels.find((l) => BUG_LABELS.includes(l));
  if (bugLabel) return { tier: "bug", reasons: [`label:${bugLabel}`] };

  return { tier: "other", reasons: [] };
}

// Within a tier, surface the more active / older issues first.
function intraScore(issue) {
  const ageDays = (Date.now() - new Date(issue.createdAt).getTime()) / 86_400_000;
  return (issue.commentsCount || 0) * 10 + Math.min(ageDays, 365) / 30;
}

export async function triage({ org = ORG, limit = LIMIT } = {}) {
  let raw;
  try {
    const { stdout } = await execFileP(
      "gh",
      [
        "search", "issues",
        "--owner", org,
        "--state", "open",
        "--limit", String(limit),
        "--json", "title,body,labels,repository,number,url,createdAt,commentsCount,author",
      ],
      { maxBuffer: 20 * 1024 * 1024 },
    );
    raw = JSON.parse(stdout);
  } catch (err) {
    const msg = err?.stderr || err?.message || String(err);
    throw new Error(
      `Could not query GitHub for org "${org}". Is the \`gh\` CLI installed and ` +
        `authenticated (\`gh auth status\`)?\n\n${msg.trim()}`,
    );
  }

  const issues = raw.map((issue) => {
    const { tier, reasons } = classify(issue);
    return { ...issue, tier, reasons, _score: intraScore(issue) };
  });

  issues.sort((a, b) => {
    if (TIERS[a.tier].rank !== TIERS[b.tier].rank) {
      return TIERS[a.tier].rank - TIERS[b.tier].rank;
    }
    return b._score - a._score;
  });

  return issues;
}

function fmtAge(createdAt) {
  const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86_400_000);
  if (days < 1) return "today";
  if (days < 30) return `${days}d`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${(days / 365).toFixed(1)}y`;
}

// CLI
if (import.meta.url === `file://${process.argv[1]}`) {
  let issues;
  try {
    issues = await triage();
  } catch (err) {
    console.error(`\n✗ triage failed\n\n${err.message}\n`);
    process.exit(1);
  }

  if (issues.length === 0) {
    console.log(`\nNo open issues found across the ${ORG} org. 🎉\n`);
    process.exit(0);
  }

  const counts = issues.reduce((acc, i) => ((acc[i.tier] = (acc[i.tier] || 0) + 1), acc), {});
  console.log(`\nTriage — ${issues.length} open issues across ${ORG}`);
  console.log(
    `  ${counts.security || 0} security · ${counts.feature || 0} feature · ` +
      `${counts.bug || 0} bug · ${counts.other || 0} other\n`,
  );

  let lastTier = null;
  let n = 0;
  for (const i of issues) {
    if (i.tier !== lastTier) {
      console.log(`\n${TIERS[i.tier].tag}`);
      lastTier = i.tier;
    }
    n += 1;
    const reasons = i.reasons.length ? `  (${i.reasons.join(", ")})` : "";
    console.log(
      `  ${String(n).padStart(2)}. ${i.repository.name}#${i.number}  ${i.title}`,
    );
    console.log(
      `      ${i.url}  · ${i.commentsCount} 💬 · ${fmtAge(i.createdAt)} old${reasons}`,
    );
  }
  console.log("");
}
