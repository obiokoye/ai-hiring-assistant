"""Regenerate web/lib/demo-fixtures.json by running the real agent (demo client) on shared/sample-data.json.

The Vercel demo has no Python service, so it ships these precomputed screenings.
Run from the repo root:  python scripts/build_demo_fixtures.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "agent-service"))

from hiring_agent import ScreeningAgent, ScreenRequest  # noqa: E402
from hiring_agent.demo import DemoClient  # noqa: E402

data = json.loads((ROOT / "shared" / "sample-data.json").read_text())
agent = ScreeningAgent(client=DemoClient(), model="demo-script")

screenings: dict[str, dict] = {}
for job in data["jobs"]:
    for candidate in job["candidates"]:
        result = agent.screen(ScreenRequest(job=job, candidate=candidate))
        screenings[candidate["email"]] = result.model_dump()

out = ROOT / "web" / "lib" / "demo-fixtures.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps({"jobs": data["jobs"], "screenings": screenings}, indent=2) + "\n")
print(f"Wrote {out.relative_to(ROOT)} ({len(screenings)} screenings)")
