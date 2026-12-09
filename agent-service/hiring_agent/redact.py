"""Blind screening: remove details the model should not judge on before it sees the CV.

The model never sees the candidate's name, contact details, links, age or date of birth.
That reduces bias and keeps personal data out of a third-party API.
"""

from __future__ import annotations

import re

_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("email", re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")),
    ("url", re.compile(r"(https?://\S+|www\.\S+|linkedin\.com/\S+|github\.com/\S+)", re.I)),
    ("date of birth", re.compile(r"(date of birth|d\.o\.b\.?|dob)\s*[:\-]?\s*[^\n]+", re.I)),
    ("age", re.compile(r"\bage\s*[:\-]\s*\d{1,2}\b", re.I)),
    ("marital status", re.compile(r"marital status\s*[:\-]\s*[^\n]+", re.I)),
]

_PHONE = re.compile(r"\+?\d[\d\s().-]{7,}\d")


def redact(cv_text: str, name: str) -> tuple[str, list[str]]:
    """Return (redacted_text, labels of what was removed)."""
    removed: list[str] = []
    text = cv_text

    for label, pattern in _PATTERNS:
        if pattern.search(text):
            text = pattern.sub(f"[{label.upper()}]", text)
            removed.append(label)

    # Phone numbers: 10+ digits, so date ranges like 2019-2022 are left alone.
    def _phone(match: re.Match[str]) -> str:
        return "[PHONE]" if sum(c.isdigit() for c in match.group()) >= 10 else match.group()

    phoned = _PHONE.sub(_phone, text)
    if phoned != text:
        text = phoned
        removed.append("phone")

    # The name goes last, so emails like amara.eze@... are caught whole first.
    for part in sorted({p for p in re.split(r"\s+", name.strip()) if len(p) > 1}):
        pattern = re.compile(rf"\b{re.escape(part)}\b", re.I)
        if pattern.search(text):
            text = pattern.sub("[CANDIDATE]", text)
            if "name" not in removed:
                removed.insert(0, "name")

    return text, removed
