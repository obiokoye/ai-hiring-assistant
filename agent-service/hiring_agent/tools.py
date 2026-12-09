"""Tools the screening agent can call, plus the code that checks and scores its final answer.

The model decides *which* requirements are met and quotes the evidence.
Our code decides the *score*, so the number is consistent and explainable.
"""

from __future__ import annotations

import json
import re
from typing import Any

from .models import RequirementMatch

TOOL_SCHEMAS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "find_evidence",
            "description": "Search the (redacted) CV for lines related to a requirement. Returns the best matching lines.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "Keywords, e.g. 'Laravel queues'"}},
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "submit_assessment",
            "description": "Submit the final assessment. Call exactly once, after gathering evidence.",
            "parameters": {
                "type": "object",
                "properties": {
                    "requirements": {"type": "array", "items": {"$ref": "#/$defs/match"}},
                    "nice_to_have": {"type": "array", "items": {"$ref": "#/$defs/match"}},
                    "summary": {"type": "string", "description": "Two neutral sentences about job fit only."},
                    "interview_questions": {"type": "array", "items": {"type": "string"}, "maxItems": 4},
                },
                "required": ["requirements", "nice_to_have", "summary", "interview_questions"],
                "$defs": {
                    "match": {
                        "type": "object",
                        "properties": {
                            "requirement": {"type": "string"},
                            "met": {"type": "boolean"},
                            "evidence": {"type": "string", "description": "Exact quote from the CV, or empty"},
                        },
                        "required": ["requirement", "met"],
                    }
                },
            },
        },
    },
]

_WORD = re.compile(r"[a-z0-9+#.]+")
_STOP = {"and", "or", "the", "a", "an", "of", "in", "with", "to", "for", "on", "years", "year", "experience", "+"}


def keywords(text: str) -> set[str]:
    return {w.strip(".") for w in _WORD.findall(text.lower()) if w.strip(".") not in _STOP and len(w.strip(".")) > 1}


def find_evidence(cv_text: str, query: str, limit: int = 3) -> dict[str, Any]:
    wanted = keywords(query)
    scored: list[tuple[int, str]] = []
    for line in (ln.strip(" •-*\t") for ln in cv_text.splitlines()):
        if not line:
            continue
        hits = len(wanted & keywords(line))
        if hits:
            scored.append((hits, line))
    scored.sort(key=lambda pair: -pair[0])
    return {"query": query, "matches": [line for _, line in scored[:limit]]}


def run_tool(name: str, arguments: str, cv_text: str) -> str:
    try:
        args = json.loads(arguments or "{}")
    except json.JSONDecodeError:
        return json.dumps({"error": "arguments were not valid JSON"})
    if name == "find_evidence":
        return json.dumps(find_evidence(cv_text, str(args.get("query", ""))))
    return json.dumps({"error": f"unknown tool '{name}'"})


def _normalise(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().lower()


def check_matches(raw: list[dict[str, Any]], expected: list[str], cv_text: str) -> list[RequirementMatch]:
    """Align the model's answers to the job's list and reject evidence that isn't really in the CV."""
    by_name = {_normalise(str(item.get("requirement", ""))): item for item in raw if isinstance(item, dict)}
    cv = _normalise(cv_text)
    checked: list[RequirementMatch] = []
    for requirement in expected:
        item = by_name.get(_normalise(requirement), {})
        evidence = str(item.get("evidence") or "").strip() or None
        met = bool(item.get("met"))
        note = None
        if not item:
            met, note = False, "Not assessed by the model."
        elif met and not evidence:
            met, note = False, "Marked as met without evidence, so not counted."
        elif met and evidence and _normalise(evidence) not in cv:
            met, note = False, "Quoted evidence is not in the CV, so not counted."
            evidence = None
        checked.append(RequirementMatch(requirement=requirement, met=met, evidence=evidence if met else None, note=note))
    return checked


def score(requirements: list[RequirementMatch], nice: list[RequirementMatch]) -> tuple[int, str]:
    """Required skills are worth 80 points, nice-to-haves 20 (or required = 100 if there are none)."""
    req_weight = 80 if nice else 100
    req_points = req_weight * sum(m.met for m in requirements) / max(len(requirements), 1)
    nice_points = (100 - req_weight) * sum(m.met for m in nice) / max(len(nice), 1) if nice else 0
    total = round(req_points + nice_points)
    if total >= 75:
        return total, "advance"
    if total >= 50:
        return total, "maybe"
    return total, "decline"
