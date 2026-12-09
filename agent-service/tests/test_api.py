"""HTTP tests for the FastAPI app, running in demo mode (no key needed)."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

SAMPLES = json.loads((Path(__file__).parents[2] / "shared" / "sample-data.json").read_text())
JOB = SAMPLES["jobs"][1]


@pytest.fixture()
def client(monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "true")
    monkeypatch.delenv("AGENT_TOKEN", raising=False)
    import importlib

    import hiring_agent.app as app_module

    importlib.reload(app_module)
    return TestClient(app_module.app)


def test_health_reports_demo_mode(client):
    body = client.get("/health").json()
    assert body["demo_mode"] is True and body["notice"] == "Demo mode: scripted AI replies"


def test_screen_returns_structured_result(client):
    payload = {"job": JOB, "candidate": JOB["candidates"][0]}
    res = client.post("/screen", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["recommendation"] == "advance" and 0 <= body["score"] <= 100
    assert len(body["requirements"]) == len(JOB["requirements"])
    assert "name" in body["redactions"]


def test_screen_validates_input(client):
    res = client.post("/screen", json={"job": {"title": "X", "requirements": []}, "candidate": {"name": "", "cv_text": "short"}})
    assert res.status_code == 422


def test_token_is_checked_when_configured(client, monkeypatch):
    monkeypatch.setenv("AGENT_TOKEN", "secret")
    payload = {"job": JOB, "candidate": JOB["candidates"][0]}
    assert client.post("/screen", json=payload).status_code == 401
    assert client.post("/screen", json=payload, headers={"X-Agent-Token": "secret"}).status_code == 200
