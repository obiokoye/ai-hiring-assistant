"""LLM provider configuration. Every provider here speaks the OpenAI Chat Completions API,
so one client works for all of them. Switch with LLM_PROVIDER in .env.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any

from .demo import DemoClient


@dataclass(frozen=True)
class Provider:
    name: str
    base_url: str | None
    key_env: str
    default_model: str


PROVIDERS: dict[str, Provider] = {
    "gemini": Provider("gemini", "https://generativelanguage.googleapis.com/v1beta/openai/", "GEMINI_API_KEY", "gemini-2.5-flash"),
    "groq": Provider("groq", "https://api.groq.com/openai/v1", "GROQ_API_KEY", "llama-3.3-70b-versatile"),
    "openai": Provider("openai", None, "OPENAI_API_KEY", "gpt-4o-mini"),
    "anthropic": Provider("anthropic", "https://api.anthropic.com/v1/", "ANTHROPIC_API_KEY", "claude-haiku-4-5"),
}

DEMO_NOTICE = "Demo mode: scripted AI replies"


def make_client() -> tuple[Any, str, bool]:
    """Return (client, model, demo_mode). Falls back to demo mode when no key is set."""
    name = os.getenv("LLM_PROVIDER", "gemini").lower()
    if name not in PROVIDERS:
        raise SystemExit(f"Unknown LLM_PROVIDER '{name}'. Choose one of: {', '.join(PROVIDERS)}")
    provider = PROVIDERS[name]
    api_key = os.getenv(provider.key_env, "").strip()

    if os.getenv("DEMO_MODE", "").lower() in {"1", "true", "yes"} or not api_key:
        return DemoClient(), "demo-script", True

    from openai import OpenAI  # imported lazily so demo mode and tests need no network client

    return OpenAI(api_key=api_key, base_url=provider.base_url), os.getenv("LLM_MODEL", provider.default_model), False
