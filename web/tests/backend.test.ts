import { describe, expect, it } from "vitest";
import { DemoBackend, LaravelBackend, BackendError } from "../lib/backend";
import { demoScreen, redact, scoreMatches } from "../lib/demo-screener";
import { isDecision, validateCandidate } from "../lib/validation";

const JOB = { title: "Laravel Developer", requirements: ["PHP 8 and Laravel", "MySQL or PostgreSQL"], nice_to_have: ["Docker"] };

describe("demo screener", () => {
  it("redacts personal details before matching", () => {
    const { text, removed } = redact("Ada Lovelace\nada@example.com | +234 803 555 0142\nWorked 2019-2022", "Ada Lovelace");
    expect(text).not.toContain("Ada");
    expect(text).not.toContain("0142");
    expect(text).toContain("2019-2022");
    expect(removed).toEqual(["name", "email", "phone"]);
  });

  it("quotes evidence and scores in code", () => {
    const s = demoScreen(JOB, "Ada", "Ada\n- Built shops on PHP 8 and Laravel 11\n- Tuned PostgreSQL queries");
    expect(s.requirements.every((m) => m.met)).toBe(true);
    expect(s.requirements[0].evidence).toBe("Built shops on PHP 8 and Laravel 11");
    expect(s.score).toBe(80);
    expect(s.recommendation).toBe("advance");
  });

  it("maps scores to recommendations", () => {
    const m = (met: boolean) => ({ requirement: "x", met, evidence: null, note: null });
    expect(scoreMatches([m(true), m(false)], [])).toEqual({ score: 50, recommendation: "maybe" });
    expect(scoreMatches([m(false)], [m(true)])).toEqual({ score: 20, recommendation: "decline" });
  });
});

describe("DemoBackend", () => {
  it("starts with pending candidates and ranks them after screening", async () => {
    const b = new DemoBackend();
    const [job] = await b.jobs();
    expect(job.pending_count).toBe(job.candidates_count);
    const detail = await b.screenPending(job.id);
    const scores = detail.candidates.map((c) => c.score ?? 0);
    expect(scores).toEqual([...scores].sort((a, z) => z - a));
    expect(detail.candidates[0].name).toBe("Amara Eze");
    expect(detail.candidates[0]).not.toHaveProperty("cv_text");
  });

  it("requires screening before a human decision", async () => {
    const b = new DemoBackend();
    await expect(b.decide(1, "advance")).rejects.toBeInstanceOf(BackendError);
    await b.screenPending(1);
    const c = await b.decide(1, "advance");
    expect(c.decision).toBe("advance");
  });

  it("screens a newly added candidate", async () => {
    const b = new DemoBackend();
    const c = await b.addCandidate(1, { name: "New Person", cv_text: "New Person\nSenior engineer\n- PHP 8 and Laravel APIs\n- MySQL and Docker" });
    expect(c.status).toBe("screened");
    expect(c.screening?.redactions).toContain("name");
  });
});

describe("LaravelBackend", () => {
  it("calls the Laravel API and unwraps resources", async () => {
    const calls: string[] = [];
    const fakeFetch = (async (url: string) => {
      calls.push(url);
      return new Response(JSON.stringify({ data: [{ id: 1, title: "Role" }] }), { status: 200 });
    }) as unknown as typeof fetch;
    const jobs = await new LaravelBackend("http://api.test/", fakeFetch).jobs();
    expect(calls).toEqual(["http://api.test/api/jobs"]);
    expect(jobs[0].title).toBe("Role");
  });

  it("turns API errors into BackendError", async () => {
    const fakeFetch = (async () => new Response(JSON.stringify({ message: "Agent service unavailable" }), { status: 502 })) as unknown as typeof fetch;
    await expect(new LaravelBackend("http://api.test", fakeFetch).screenPending(1)).rejects.toMatchObject({ status: 502, message: "Agent service unavailable" });
  });
});

describe("validation", () => {
  it("rejects short CVs and bad emails", () => {
    const { errors } = validateCandidate({ name: "A", email: "nope", cv_text: "too short" });
    expect(Object.keys(errors ?? {})).toEqual(["name", "email", "cv_text"]);
  });
  it("accepts valid input", () => {
    expect(validateCandidate({ name: "Ada", cv_text: "x".repeat(50) }).data?.name).toBe("Ada");
    expect(isDecision("advance") && !isDecision("hire")).toBe(true);
  });
});
