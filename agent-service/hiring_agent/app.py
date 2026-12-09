"""HTTP API for the screening agent (FastAPI ≈ routes/api.php + a controller).

The Laravel app calls POST /screen with the job and the candidate's CV.
"""

from __future__ import annotations

import os
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException

from .agent import ScreeningAgent, ScreeningError
from .models import ScreeningResult, ScreenRequest
from .providers import DEMO_NOTICE, make_client

load_dotenv()

app = FastAPI(title="AI Hiring Assistant: agent service", version="1.0.0")
_client, _model, _demo = make_client()
if _demo:
    print(f"⚠️  {DEMO_NOTICE} (set GEMINI_API_KEY in .env for real screening)")


def get_agent() -> ScreeningAgent:
    return ScreeningAgent(client=_client, model=_model)


def check_token(x_agent_token: str | None = Header(default=None)) -> None:
    """Optional shared secret between Laravel and this service (AGENT_TOKEN in both .env files)."""
    expected = os.getenv("AGENT_TOKEN", "")
    if expected and x_agent_token != expected:
        raise HTTPException(status_code=401, detail="Invalid agent token")


@app.get("/health")
def health() -> dict[str, Any]:
    return {"ok": True, "model": _model, "demo_mode": _demo, "notice": DEMO_NOTICE if _demo else None}


@app.post("/screen", response_model=ScreeningResult, dependencies=[Depends(check_token)])
def screen(request: ScreenRequest, agent: ScreeningAgent = Depends(get_agent)) -> ScreeningResult:
    try:
        return agent.screen(request)
    except ScreeningError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
