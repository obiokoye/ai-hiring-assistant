"""Request and response shapes for the screening service (Pydantic ≈ Laravel Form Requests + API Resources)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class JobSpec(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    requirements: list[str] = Field(min_length=1, max_length=12)
    nice_to_have: list[str] = Field(default_factory=list, max_length=8)


class CandidateIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    cv_text: str = Field(min_length=40, max_length=20_000)


class ScreenRequest(BaseModel):
    job: JobSpec
    candidate: CandidateIn


class RequirementMatch(BaseModel):
    requirement: str
    met: bool
    evidence: str | None = Field(default=None, description="Verbatim quote from the CV that proves it")
    note: str | None = None


class ToolStep(BaseModel):
    tool: str
    arguments: dict[str, object]
    result_preview: str


class ScreeningResult(BaseModel):
    score: int = Field(ge=0, le=100)
    recommendation: Literal["advance", "maybe", "decline"]
    summary: str
    requirements: list[RequirementMatch]
    nice_to_have: list[RequirementMatch]
    interview_questions: list[str]
    redactions: list[str]
    steps: list[ToolStep]
    model: str
