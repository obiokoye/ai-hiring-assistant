// Demo-mode screener for CVs pasted into the hosted demo (no Python service on Vercel).
// It mirrors the agent service's checks: blind the CV, find a quoted line per requirement,
// and let code (not the model) compute the score. Scores here are illustrations only.

import type { RequirementMatch, Screening } from "./types";

const STOP = new Set(["and", "or", "the", "a", "an", "of", "in", "with", "to", "for", "on", "years", "year", "experience", "+"]);

export function keywords(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z0-9+#.]+/g) ?? [];
  return new Set(words.map((w) => w.replace(/^\.+|\.+$/g, "")).filter((w) => w.length > 1 && !STOP.has(w)));
}

export function redact(cv: string, name: string): { text: string; removed: string[] } {
  const removed: string[] = [];
  let text = cv;
  const rules: [string, RegExp][] = [
    ["email", /[\w.+-]+@[\w-]+\.[\w.-]+/g],
    ["url", /(https?:\/\/\S+|www\.\S+|linkedin\.com\/\S+|github\.com\/\S+)/gi],
    ["date of birth", /(date of birth|d\.o\.b\.?|dob)\s*[:-]?\s*[^\n]+/gi],
    ["age", /\bage\s*[:-]\s*\d{1,2}\b/gi],
  ];
  for (const [label, re] of rules) {
    if (text.match(re)) {
      text = text.replace(re, `[${label.toUpperCase()}]`);
      removed.push(label);
    }
  }
  const phoned = text.replace(/\+?\d[\d\s().-]{7,}\d/g, (m) => ((m.match(/\d/g) ?? []).length >= 10 ? "[PHONE]" : m));
  if (phoned !== text) {
    text = phoned;
    removed.push("phone");
  }
  for (const part of name.split(/\s+/).filter((p) => p.length > 1)) {
    const re = new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    if (re.test(text)) {
      text = text.replace(re, "[CANDIDATE]");
      if (!removed.includes("name")) removed.unshift("name");
    }
  }
  return { text, removed };
}

function satisfies(requirement: string, line: string): boolean {
  const have = keywords(line);
  return requirement.split(/\bor\b/i).some((option) => {
    const wanted = [...keywords(option)];
    const hits = wanted.filter((w) => have.has(w)).length;
    return wanted.length > 0 && hits >= Math.max(1, Math.ceil((wanted.length * 2) / 3));
  });
}

function match(requirement: string, lines: string[]): RequirementMatch {
  const evidence = lines.find((line) => satisfies(requirement, line)) ?? null;
  return { requirement, met: evidence !== null, evidence, note: null };
}

export function scoreMatches(reqs: RequirementMatch[], nice: RequirementMatch[]): { score: number; recommendation: Screening["recommendation"] } {
  const reqWeight = nice.length ? 80 : 100;
  const reqPoints = (reqWeight * reqs.filter((m) => m.met).length) / Math.max(reqs.length, 1);
  const nicePoints = nice.length ? ((100 - reqWeight) * nice.filter((m) => m.met).length) / nice.length : 0;
  const score = Math.round(reqPoints + nicePoints);
  return { score, recommendation: score >= 75 ? "advance" : score >= 50 ? "maybe" : "decline" };
}

export function demoScreen(job: { title: string; requirements: string[]; nice_to_have: string[] }, name: string, cv: string): Screening {
  const { text, removed } = redact(cv, name);
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^[\s•\-*]+|[\s•\-*]+$/g, ""))
    .filter(Boolean);
  const requirements = job.requirements.map((r) => match(r, lines));
  const nice = job.nice_to_have.map((r) => match(r, lines));
  const met = requirements.filter((m) => m.met).map((m) => m.requirement);
  const gaps = [...requirements, ...nice].filter((m) => !m.met).map((m) => m.requirement);
  const { score, recommendation } = scoreMatches(requirements, nice);
  return {
    score,
    recommendation,
    summary:
      `The CV shows ${met.length} of ${requirements.length} required skills for the ${job.title} role` +
      (met.length ? `, including ${met[0]}.` : ".") +
      (gaps.length ? ` Main gaps: ${gaps.slice(0, 2).join(", ")}.` : " No gaps against the listed requirements."),
    requirements,
    nice_to_have: nice,
    interview_questions: gaps.slice(0, 3).map((g) => `The role needs ${g}. Tell us about the closest thing you have done.`),
    redactions: removed,
    steps: [
      ...[...job.requirements, ...job.nice_to_have].map((q) => ({ tool: "find_evidence", arguments: { query: q }, result_preview: "" })),
      { tool: "submit_assessment", arguments: {}, result_preview: "assessment received" },
    ],
    model: "demo-script",
  };
}
