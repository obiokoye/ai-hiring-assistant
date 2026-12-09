// Request validation for new candidates (≈ a Laravel Form Request).

import type { Decision, NewCandidate } from "./types";

export function validateCandidate(body: unknown): { data?: NewCandidate; errors?: Record<string, string> } {
  const b = (body ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};
  const name = typeof b.name === "string" ? b.name.trim() : "";
  const email = typeof b.email === "string" ? b.email.trim() : "";
  const cv = typeof b.cv_text === "string" ? b.cv_text.trim() : "";
  if (name.length < 2 || name.length > 120) errors.name = "Name must be 2 to 120 characters.";
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Email is not valid.";
  if (cv.length < 40) errors.cv_text = "Paste at least a few lines of the CV (40+ characters).";
  if (cv.length > 20000) errors.cv_text = "CV is too long (20,000 characters max).";
  return Object.keys(errors).length ? { errors } : { data: { name, email: email || undefined, cv_text: cv } };
}

export function isDecision(value: unknown): value is Decision {
  return value === "advance" || value === "reject";
}
