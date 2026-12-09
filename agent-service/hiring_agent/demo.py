"""Demo mode: a scripted stand-in for the LLM, so the whole stack runs with no API key.

It speaks the same Chat Completions shape as the real client and follows the same
script a real model would: search the CV for every requirement, then submit an assessment.
Its judgements are simple keyword rules, so treat the scores as illustrations only.
"""

from __future__ import annotations

import json
import math
import re
from types import SimpleNamespace as NS
from typing import Any

from .tools import keywords

QUESTION_TEMPLATES = [
    "The role needs {req}. Tell us about the closest thing you have done.",
    "How would you get up to speed on {req} in your first month?",
    "Walk us through a project where {req} would have helped. What did you use instead?",
]


def _satisfies(requirement: str, line: str) -> bool:
    """'MySQL or PostgreSQL' is met by either side; each side needs 2/3 of its keywords."""
    for option in re.split(r"\bor\b", requirement, flags=re.I):
        wanted = keywords(option)
        if wanted and len(wanted & keywords(line)) >= max(1, math.ceil(len(wanted) * 2 / 3)):
            return True
    return False


_PLAIN_WORDS = {"queues", "automated", "testing", "retrieval", "strong", "experience", "knowledge", "building"}


def _lower_first(text: str) -> str:
    """'Queues and jobs' reads better mid-sentence as 'queues and jobs'; 'MySQL' and 'Python' stay as they are."""
    first = text.split(" ", 1)[0]
    return text[0].lower() + text[1:] if first.lower() in _PLAIN_WORDS else text


def _reply(content: str | None = None, tool_calls: list[NS] | None = None) -> NS:
    return NS(choices=[NS(message=NS(content=content, tool_calls=tool_calls))])


def _call(call_id: str, name: str, args: dict[str, Any]) -> NS:
    return NS(id=call_id, function=NS(name=name, arguments=json.dumps(args)))


class DemoClient:
    def __init__(self) -> None:
        self.chat = NS(completions=NS(create=self._create))

    def _create(self, *, messages: list[dict[str, Any]], **_: Any) -> NS:
        job = self._job(messages)
        wanted = job["requirements"] + job.get("nice_to_have", [])
        searched = self._search_results(messages)

        if not searched:
            calls = [_call(f"ev{i}", "find_evidence", {"query": req}) for i, req in enumerate(wanted)]
            return _reply(tool_calls=calls)

        def judge(req: str) -> dict[str, Any]:
            lines = searched.get(req, [])
            best = next((ln for ln in lines if _satisfies(req, ln)), None)
            return {"requirement": req, "met": best is not None, "evidence": best or ""}

        reqs = [judge(r) for r in job["requirements"]]
        nice = [judge(r) for r in job.get("nice_to_have", [])]
        met = [r["requirement"] for r in reqs if r["met"]]
        gaps = [r["requirement"] for r in reqs + nice if not r["met"]]

        summary = (
            f"The CV shows {len(met)} of {len(reqs)} required skills for the {job['title']} role"
            + (f", including {_lower_first(met[0])}." if met else ".")
            + (f" Main gaps: {', '.join(_lower_first(g) for g in gaps[:2])}." if gaps else " No gaps against the listed requirements.")
        )
        questions = [QUESTION_TEMPLATES[i % len(QUESTION_TEMPLATES)].format(req=_lower_first(g)) for i, g in enumerate(gaps[:3])]
        if met:
            questions.append(f"Pick one project that used {_lower_first(met[0])}. What was the hardest bug and how did you fix it?")

        args = {"requirements": reqs, "nice_to_have": nice, "summary": summary, "interview_questions": questions}
        return _reply(tool_calls=[_call("final", "submit_assessment", args)])

    @staticmethod
    def _job(messages: list[dict[str, Any]]) -> dict[str, Any]:
        first_user = next(m["content"] for m in messages if m["role"] == "user")
        raw = first_user.split("JOB:\n", 1)[1].split("\n\nCV (redacted):", 1)[0]
        return json.loads(raw)

    @staticmethod
    def _search_results(messages: list[dict[str, Any]]) -> dict[str, list[str]]:
        results: dict[str, list[str]] = {}
        for m in messages:
            if m["role"] == "tool":
                data = json.loads(m["content"])
                if "query" in data:
                    results[data["query"]] = data.get("matches", [])
        return results
