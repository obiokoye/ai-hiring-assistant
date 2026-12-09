// Where the data lives. With LARAVEL_API_URL set, every call goes to the Laravel API
// (which calls the Python agent). Without it, an in-memory demo store is used, so the
// UI works on Vercel with no backend and no API key.

import fixtures from "./demo-fixtures.json";
import { demoScreen } from "./demo-screener";
import type { Candidate, Decision, Job, JobDetail, NewCandidate, Screening, Status } from "./types";

export const DEMO_NOTICE = "Demo mode: scripted AI replies";

export interface Backend {
  status(): Promise<Status>;
  jobs(): Promise<Job[]>;
  job(id: number): Promise<JobDetail | null>;
  addCandidate(jobId: number, input: NewCandidate): Promise<Candidate>;
  screenPending(jobId: number): Promise<JobDetail>;
  decide(candidateId: number, decision: Decision): Promise<Candidate>;
}

export class BackendError extends Error {
  constructor(message: string, public status = 500) {
    super(message);
  }
}

// ---------------------------------------------------------------- Laravel

export class LaravelBackend implements Backend {
  constructor(private baseUrl: string, private fetcher: typeof fetch = fetch) {}

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await this.fetcher(`${this.baseUrl.replace(/\/$/, "")}/api${path}`, {
      ...init,
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      cache: "no-store",
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new BackendError(body.message ?? `Laravel API error ${res.status}`, res.status);
    return (body.data ?? body) as T;
  }

  async status(): Promise<Status> {
    const health = await this.call<{ agent_demo_mode?: boolean }>("/health").catch(() => ({ agent_demo_mode: undefined }));
    return { mode: "laravel", notice: health.agent_demo_mode ? DEMO_NOTICE : null };
  }
  jobs() {
    return this.call<Job[]>("/jobs");
  }
  job(id: number) {
    return this.call<JobDetail>(`/jobs/${id}`).catch((e: BackendError) => (e.status === 404 ? null : Promise.reject(e)));
  }
  addCandidate(jobId: number, input: NewCandidate) {
    return this.call<Candidate>(`/jobs/${jobId}/candidates`, { method: "POST", body: JSON.stringify(input) });
  }
  screenPending(jobId: number) {
    return this.call<JobDetail>(`/jobs/${jobId}/screen`, { method: "POST" });
  }
  decide(candidateId: number, decision: Decision) {
    return this.call<Candidate>(`/candidates/${candidateId}/decision`, { method: "POST", body: JSON.stringify({ decision }) });
  }
}

// ---------------------------------------------------------------- Demo

type DemoJob = Omit<Job, "candidates_count" | "pending_count">;

export class DemoBackend implements Backend {
  private jobsList: DemoJob[] = [];
  private candidates: (Candidate & { cv_text: string })[] = [];
  private nextId = 1;

  constructor(startScreened = false) {
    fixtures.jobs.forEach((job, i) => {
      const id = i + 1;
      this.jobsList.push({ id, title: job.title, team: job.team, location: job.location, requirements: job.requirements, nice_to_have: job.nice_to_have });
      for (const c of job.candidates) {
        const screening = (fixtures.screenings as Record<string, Screening>)[c.email];
        this.candidates.push(this.make(id, c.name, c.email, c.cv_text, startScreened ? screening : null));
      }
    });
  }

  private make(jobId: number, name: string, email: string | null, cvText: string, screening: Screening | null) {
    const minutesAgo = 90 - this.nextId * 7;
    return {
      id: this.nextId++,
      job_opening_id: jobId,
      name,
      email,
      cv_text: cvText,
      status: screening ? ("screened" as const) : ("pending" as const),
      score: screening?.score ?? null,
      recommendation: screening?.recommendation ?? null,
      screening,
      error: null,
      decision: null,
      decided_at: null,
      created_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    };
  }

  private public(c: Candidate & { cv_text: string }): Candidate {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { cv_text, ...rest } = c;
    return rest;
  }

  async status(): Promise<Status> {
    return { mode: "demo", notice: DEMO_NOTICE };
  }

  async jobs(): Promise<Job[]> {
    return this.jobsList.map((j) => {
      const mine = this.candidates.filter((c) => c.job_opening_id === j.id);
      return { ...j, candidates_count: mine.length, pending_count: mine.filter((c) => c.status === "pending").length };
    });
  }

  async job(id: number): Promise<JobDetail | null> {
    const job = (await this.jobs()).find((j) => j.id === id);
    if (!job) return null;
    const candidates = this.candidates
      .filter((c) => c.job_opening_id === id)
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.id - a.id)
      .map((c) => this.public(c));
    return { ...job, candidates };
  }

  private screen(c: Candidate & { cv_text: string }) {
    const job = this.jobsList.find((j) => j.id === c.job_opening_id)!;
    const fixture = c.email ? (fixtures.screenings as Record<string, Screening>)[c.email] : undefined;
    const screening = fixture ?? demoScreen(job, c.name, c.cv_text);
    Object.assign(c, { status: "screened", screening, score: screening.score, recommendation: screening.recommendation });
  }

  async addCandidate(jobId: number, input: NewCandidate): Promise<Candidate> {
    if (!this.jobsList.some((j) => j.id === jobId)) throw new BackendError("Job not found", 404);
    const c = this.make(jobId, input.name, input.email || null, input.cv_text, null);
    c.created_at = new Date().toISOString();
    // Pasted CVs are screened fresh; sample emails would otherwise reuse fixtures.
    const job = this.jobsList.find((j) => j.id === jobId)!;
    const screening = demoScreen(job, c.name, c.cv_text);
    Object.assign(c, { status: "screened", screening, score: screening.score, recommendation: screening.recommendation });
    this.candidates.push(c);
    return this.public(c);
  }

  async screenPending(jobId: number): Promise<JobDetail> {
    this.candidates.filter((c) => c.job_opening_id === jobId && c.status === "pending").forEach((c) => this.screen(c));
    const job = await this.job(jobId);
    if (!job) throw new BackendError("Job not found", 404);
    return job;
  }

  async decide(candidateId: number, decision: Decision): Promise<Candidate> {
    const c = this.candidates.find((x) => x.id === candidateId);
    if (!c) throw new BackendError("Candidate not found", 404);
    if (c.status !== "screened") throw new BackendError("Screen the candidate before deciding", 422);
    Object.assign(c, { decision, decided_at: new Date().toISOString() });
    return this.public(c);
  }
}

// One demo store per server process (it resets when the server restarts).
const globalStore = globalThis as unknown as { __hiringDemo?: DemoBackend };

export function getBackend(): Backend {
  const url = process.env.LARAVEL_API_URL?.trim();
  if (url && process.env.DEMO_MODE !== "true") return new LaravelBackend(url);
  globalStore.__hiringDemo ??= new DemoBackend();
  return globalStore.__hiringDemo;
}
