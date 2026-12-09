"use client";

import type { Candidate, Decision, RequirementMatch } from "@/lib/types";
import { RecBadge, ScoreRing } from "./ScoreRing";

function Matches({ title, items }: { title: string; items: RequirementMatch[] }) {
  if (!items.length) return null;
  return (
    <section className="block">
      <h3>
        {title} <span className="muted">{items.filter((m) => m.met).length}/{items.length}</span>
      </h3>
      <ul className="matches">
        {items.map((m) => (
          <li key={m.requirement} className={m.met ? "met" : "gap"}>
            <span className="tick" aria-hidden>{m.met ? "✓" : "✕"}</span>
            <div>
              <strong>{m.requirement}</strong>
              {m.evidence && <q>{m.evidence}</q>}
              {m.note && <em className="note">{m.note}</em>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CandidateDetail({
  candidate,
  busy,
  onDecide,
}: {
  candidate: Candidate | null;
  busy: boolean;
  onDecide: (id: number, decision: Decision) => void;
}) {
  if (!candidate) return <aside className="detail empty">Select a candidate to see the AI&apos;s reasoning.</aside>;
  const s = candidate.screening;
  const searches = s?.steps.filter((st) => st.tool === "find_evidence").length ?? 0;

  return (
    <aside className="detail" id="detail">
      <header className="detail-head">
        <ScoreRing score={candidate.score} recommendation={candidate.recommendation} size={72} />
        <div>
          <h2>{candidate.name}</h2>
          <div className="row">
            <RecBadge recommendation={candidate.recommendation} />
            {candidate.decision && <span className={`badge decided-${candidate.decision}`}>{candidate.decision === "advance" ? "✓ Interview" : "Rejected"} by you</span>}
          </div>
        </div>
      </header>

      {!s && candidate.status === "failed" && <p className="error">Screening failed: {candidate.error}</p>}
      {!s && candidate.status === "pending" && <p className="muted">Not screened yet. Click “Run AI screening”.</p>}

      {s && (
        <>
          <p className="summary">{s.summary}</p>
          {s.redactions.length > 0 && (
            <p className="blind">
              <span aria-hidden>🛡️</span> Blind screening: the AI never saw this candidate&apos;s {s.redactions.join(", ")}.
            </p>
          )}
          <Matches title="Requirements" items={s.requirements} />
          <Matches title="Nice to have" items={s.nice_to_have} />
          {s.interview_questions.length > 0 && (
            <section className="block">
              <h3>Suggested interview questions</h3>
              <ol className="questions">
                {s.interview_questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
            </section>
          )}
          <section className="block trace">
            <h3>Agent trace</h3>
            <p className="mono">
              redact → find_evidence ×{searches} → submit_assessment → score in code
              <span className="muted"> · {s.model}</span>
            </p>
          </section>
        </>
      )}

      <footer className="decide">
        <p className="muted">The AI recommends. You decide.</p>
        <div className="row">
          <button className="btn btn-green" disabled={busy || candidate.status !== "screened"} onClick={() => onDecide(candidate.id, "advance")}>
            Invite to interview
          </button>
          <button className="btn btn-ghost" disabled={busy || candidate.status !== "screened"} onClick={() => onDecide(candidate.id, "reject")}>
            Reject
          </button>
        </div>
      </footer>
    </aside>
  );
}
