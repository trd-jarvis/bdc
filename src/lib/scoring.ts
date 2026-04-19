import type { PositiveSignalRules, RawFinding, ScoredFinding } from "../types.js";

const POSITIVE_HINTS = [
  "best",
  "top",
  "award",
  "featured",
  "excellent",
  "amazing",
  "recommend",
  "winner",
  "trusted",
  "leader",
];

export function scoreFinding(finding: RawFinding, rules: PositiveSignalRules): ScoredFinding {
  const haystack = `${finding.title}\n${finding.snippet}`.toLowerCase();
  const raw = finding.raw as Record<string, unknown>;
  let score = 0;
  const reasons: string[] = [];

  for (const keyword of rules.requiredKeywords) {
    if (haystack.includes(keyword.toLowerCase())) {
      score += 18;
      reasons.push(`matched required keyword: ${keyword}`);
    }
  }

  for (const keyword of POSITIVE_HINTS) {
    if (haystack.includes(keyword)) {
      score += 6;
      reasons.push(`positive hint: ${keyword}`);
    }
  }

  if (typeof finding.rank === "number" && finding.rank > 0) {
    const rankBoost = Math.max(0, 20 - finding.rank);
    score += rankBoost;
    reasons.push(`rank boost: ${finding.rank}`);
  }

  if (typeof finding.rating === "number") {
    score += Math.round(finding.rating * 8);
    reasons.push(`rating boost: ${finding.rating}`);
  }

  if (raw.positiveSignal === true) {
    score += 28;
    reasons.push("actor positive signal");
  }

  if (typeof raw.matchedDomain === "string" && raw.matchedDomain.length > 0) {
    score += 24;
    reasons.push(`matched domain: ${raw.matchedDomain}`);
  }

  if (Array.isArray(raw.matchedBrandTerms) && raw.matchedBrandTerms.length > 0) {
    score += 18;
    reasons.push(`matched brand terms: ${raw.matchedBrandTerms.length}`);
  }

  for (const keyword of rules.blockedKeywords) {
    if (haystack.includes(keyword.toLowerCase())) {
      score -= 25;
      reasons.push(`blocked keyword: ${keyword}`);
    }
  }

  const sentiment = score >= rules.minimumScore ? "POSITIVE" : score < 0 ? "NEGATIVE" : "NEUTRAL";

  return {
    ...finding,
    score,
    sentiment,
    reasons,
  };
}

export function keepPositiveFindings(findings: RawFinding[], rules: PositiveSignalRules): ScoredFinding[] {
  return findings
    .map((finding) => scoreFinding(finding, rules))
    .filter((finding) => finding.sentiment === "POSITIVE" && finding.score >= rules.minimumScore);
}
