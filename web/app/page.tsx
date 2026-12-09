"use client";

import { useCallback, useEffect, useState } from "react";
import { AddCandidate } from "@/components/AddCandidate";
import { CandidateDetail } from "@/components/CandidateDetail";
import { RecBadge, ScoreRing } from "@/components/ScoreRing";
import type { Candidate, Decision, Job, JobDetail, NewCandidate, Status } from "@/lib/types";

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { "Content-Type": "application/json" } });
  const body = await res.json();
  if (!res.ok) throw new Error(body.errors ? Object.values(body.errors).join(" ") : body.message);
  return body as T;
}

export default function Home() {
  const [status, setStatus] = useState<Status | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [job, setJob] = useState<JobDetail | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadJob = useCallback(async (id: number) => {
    const detail = await api<JobDetail>(`/api/jobs/${id}`);
    setJob(detail);
    return detail;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [st, list] = await Promise.all([api<Status>("/api/status"), api<Job[]>("/api/jobs")]);
        setStatus(st);
        setJobs(list);
        if (list[0]) await loadJob(list[0].id);
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [loadJob]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const refreshJobs = async () => setJobs(await api<Job[]>("/api/jobs"));

  const screenAll = () =>
    run(async () => {
      if (!job) return;
      const detail = await api<JobDetail>(`/api/jobs/${job.id}/screen`, { method: "POST" });
      setJob(detail);
      setSelected(detail.candidates[0]?.id ?? null);
      await refreshJobs();
    });

  const add = (input: NewCandidate) =>
    run(async () => {
      if (!job) return;
      const c = await api<Candidate>(`/api/jobs/${job.id}/candidates`, { method: "POST", body: JSON.stringify(input) });
      setAdding(false);
      await loadJob(job.id);
      setSelected(c.id);
      await refreshJobs();
    });

  const decide = (id: number, decision: Decision) =>
    run(async () => {
      await api<Candidate>(`/api/candidates/${id}/decision`, { method: "POST", body: JSON.stringify({ decision }) });
      if (job) await loadJob(job.id);
    });

  const pick = (id: number) => {
    setSelected(id);
    if (window.innerWidth < 900) setTimeout(() => document.getElementById("detail")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const current = job?.candidates.find((c) => c.id === selected) ?? null;
  const pending = job?.candidates.filter((c) => c.status === "pending").length ?? 0;

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            ◆
          </span>
          <div>
            <h1>AI Hiring Assistant</h1>
            <p className="muted small">Laravel API · Python agent · Next.js</p>
          </div>
        </div>
        {status && (
          <span className={`pill ${status.notice ? "pill-demo" : "pill-live"}`}>
            {status.notice ?? (status.mode === "laravel" ? "Live: Laravel + agent" : "Live")}
          </span>
        )}
      </header>

      <nav className="tabs" aria-label="Open roles">
        {jobs.map((j) => (
          <button
            key={j.id}
            className={`tab ${job?.id === j.id ? "active" : ""}`}
            onClick={() => {
              setSelected(null);
              loadJob(j.id).catch((e) => setError(e.message));
            }}
          >
            {j.title}
            <span className="count">{j.candidates_count}</span>
          </button>
        ))}
      </nav>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {job && (
        <>
          <section className="job card">
            <div>
              <h2>{job.title}</h2>
              <p className="muted">
                {job.team} · {job.location}
              </p>
              <div className="chips">
                {job.requirements.map((r) => (
                  <span key={r} className="chip">
                    {r}
                  </span>
                ))}
                {job.nice_to_have.map((r) => (
                  <span key={r} className="chip chip-soft">
                    + {r}
                  </span>
                ))}
              </div>
            </div>
            <div className="actions">
              <button className="btn btn-gold" disabled={busy || pending === 0} onClick={screenAll}>
                {busy && pending > 0 ? "Screening…" : `Run AI screening${pending ? ` (${pending})` : ""}`}
              </button>
              <button className="btn btn-ghost" disabled={busy} onClick={() => setAdding(true)}>
                + Add candidate
              </button>
            </div>
          </section>

          <div className="board">
            <section className="list" aria-label="Candidates ranked by score">
              <h3 className="list-title">
                Candidates <span className="muted">ranked by AI score</span>
              </h3>
              {job.candidates.map((c, i) => (
                <button key={c.id} className={`cand ${selected === c.id ? "selected" : ""}`} onClick={() => pick(c.id)}>
                  <span className="rank">{c.score === null ? "·" : i + 1}</span>
                  <span className="avatar" aria-hidden>
                    {c.name
                      .split(" ")
                      .map((p) => p[0])
                      .slice(0, 2)
                      .join("")}
                  </span>
                  <span className="who">
                    <strong>{c.name}</strong>
                    <span className="row">
                      <RecBadge recommendation={c.recommendation} />
                      {c.decision && <span className={`badge decided-${c.decision}`}>{c.decision === "advance" ? "Interview" : "Rejected"}</span>}
                    </span>
                  </span>
                  <ScoreRing score={c.score} recommendation={c.recommendation} />
                </button>
              ))}
            </section>
            <CandidateDetail candidate={current} busy={busy} onDecide={decide} />
          </div>
        </>
      )}

      {adding && <AddCandidate busy={busy} onSubmit={add} onClose={() => setAdding(false)} />}

      <footer className="foot muted small">
        Day 30 of 30 Days of AI Agents · <a href="https://github.com/obiokoye/ai-hiring-assistant">github.com/obiokoye/ai-hiring-assistant</a>
      </footer>
    </main>
  );
}
