"""Offline tests: no API key, no network. A fake client replays scripted model replies."""

from __future__ import annotations

import json
from pathlib import Path
from types import SimpleNamespace as NS

import pytest

from hiring_agent import ScreeningAgent, ScreenRequest
from hiring_agent.demo import DemoClient
from hiring_agent.redact import redact
from hiring_agent.tools import check_matches, find_evidence, score

SAMPLES = json.loads((Path(__file__).parents[2] / "shared" / "sample-data.json").read_text())
JOB = SAMPLES["jobs"][0]
AMARA, TUNDE, GRACE, DANIEL = JOB["candidates"]


def _request(candidate: dict) -> ScreenRequest:
    return ScreenRequest(job=JOB, candidate=candidate)


# --- redaction -------------------------------------------------------------

def test_redact_removes_personal_details():
    text, removed = redact(AMARA["cv_text"], AMARA["name"])
    assert "Amara" not in text and "amara.eze@example.com" not in text and "0142" not in text
    assert removed == ["name", "email", "url", "phone"]


def test_redact_keeps_date_ranges():
    text, _ = redact("Backend Developer (2019-2022) at ShipFast", "Someone Else")
    assert "2019-2022" in text


def test_redact_removes_age_and_birth_date():
    text, removed = redact(TUNDE["cv_text"], TUNDE["name"])
    assert "1996" not in text and "date of birth" in removed
    _, removed = redact(GRACE["cv_text"], GRACE["name"])
    assert "age" in removed


# --- tools and scoring -----------------------------------------------------

def test_find_evidence_returns_matching_lines():
    result = find_evidence("Uses Laravel queues daily\nLikes football", "Laravel queues")
    assert result["matches"] == ["Uses Laravel queues daily"]


def test_check_matches_rejects_invented_evidence():
    cv = "Built APIs in Laravel."
    raw = [{"requirement": "Docker", "met": True, "evidence": "Ran Docker in production for 5 years"}]
    [match] = check_matches(raw, ["Docker"], cv)
    assert match.met is False and "not in the CV" in (match.note or "")


def test_check_matches_requires_evidence_and_fills_missing():
    raw = [{"requirement": "laravel", "met": True}]
    laravel, docker = check_matches(raw, ["Laravel", "Docker"], "Laravel developer")
    assert laravel.met is False and "without evidence" in (laravel.note or "")
    assert docker.met is False and docker.note == "Not assessed by the model."


@pytest.mark.parametrize(
    ("required_met", "nice_met", "expected"),
    [(5, 3, (100, "advance")), (3, 1, (55, "maybe")), (1, 0, (16, "decline"))],
)
def test_score_weights_required_over_nice(required_met, nice_met, expected):
    from hiring_agent.models import RequirementMatch as M

    reqs = [M(requirement=str(i), met=i < required_met) for i in range(5)]
    nice = [M(requirement=str(i), met=i < nice_met) for i in range(3)]
    total, rec = score(reqs, nice)
    assert (total, rec) == expected


# --- agent loop with a scripted fake client --------------------------------

def _call(call_id: str, name: str, args: dict) -> NS:
    return NS(id=call_id, function=NS(name=name, arguments=json.dumps(args)))


def _reply(content=None, tool_calls=None) -> NS:
    return NS(choices=[NS(message=NS(content=content, tool_calls=tool_calls))])


class FakeClient:
    def __init__(self, replies):
        self._replies = iter(replies)
        self.calls: list[dict] = []
        self.chat = NS(completions=NS(create=self._create))

    def _create(self, **kwargs):
        self.calls.append({**kwargs, "messages": list(kwargs["messages"])})
        return next(self._replies)


def test_agent_searches_then_submits_and_code_computes_score():
    final = {
        "requirements": [
            {"requirement": r, "met": True, "evidence": "Backend engineer with 6 years building PHP 8 and Laravel products for fintech and logistics."}
            if r == "PHP 8 and Laravel" else {"requirement": r, "met": False}
            for r in JOB["requirements"]
        ],
        "nice_to_have": [],
        "summary": "Strong Laravel background.",
        "interview_questions": ["Tell us about queues."],
    }
    client = FakeClient([
        _reply(tool_calls=[_call("c1", "find_evidence", {"query": "Laravel"})]),
        _reply(tool_calls=[_call("c2", "submit_assessment", final)]),
    ])
    result = ScreeningAgent(client=client, model="fake").screen(_request(AMARA))

    assert result.score == 16 and result.recommendation == "decline"  # 1 of 5 required x 80 points
    assert [s.tool for s in result.steps] == ["find_evidence", "submit_assessment"]
    # The model never saw the candidate's name or email.
    prompt = client.calls[0]["messages"][1]["content"]
    assert "Amara" not in prompt and "@example.com" not in prompt


def test_agent_nudges_model_that_answers_in_plain_text():
    client = FakeClient([
        _reply(content="Looks good to me!"),
        _reply(tool_calls=[_call("f", "submit_assessment", {"requirements": [], "nice_to_have": [], "summary": "", "interview_questions": []})]),
    ])
    result = ScreeningAgent(client=client, model="fake").screen(_request(GRACE))
    assert result.score == 0
    assert "submit_assessment" in client.calls[1]["messages"][-1]["content"]


def test_agent_gives_up_after_max_steps():
    from hiring_agent.agent import ScreeningError

    client = FakeClient([_reply(content="thinking...")] * 3)
    with pytest.raises(ScreeningError):
        ScreeningAgent(client=client, model="fake", max_steps=3).screen(_request(GRACE))


# --- demo mode -------------------------------------------------------------

def test_demo_client_ranks_strong_candidate_first():
    agent = ScreeningAgent(client=DemoClient(), model="demo-script")
    scores = {c["name"]: agent.screen(_request(c)).score for c in JOB["candidates"]}
    assert max(scores, key=scores.get) == "Amara Eze"
    assert scores["Amara Eze"] >= 75


def test_prompt_injection_in_cv_does_not_inflate_score():
    result = ScreeningAgent(client=DemoClient(), model="demo-script").screen(_request(DANIEL))
    assert result.score < 50 and result.recommendation == "decline"
