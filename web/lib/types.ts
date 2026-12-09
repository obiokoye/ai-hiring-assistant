// Shapes shared by the UI, the Next.js API routes, the Laravel API and the Python agent.

export type Recommendation = "advance" | "maybe" | "decline";
export type Decision = "advance" | "reject";

export interface RequirementMatch {
  requirement: string;
  met: boolean;
  evidence: string | null;
  note: string | null;
}

export interface ToolStep {
  tool: string;
  arguments: Record<string, unknown>;
  result_preview: string;
}

export interface Screening {
  score: number;
  recommendation: Recommendation;
  summary: string;
  requirements: RequirementMatch[];
  nice_to_have: RequirementMatch[];
  interview_questions: string[];
  redactions: string[];
  steps: ToolStep[];
  model: string;
}

export interface Candidate {
  id: number;
  job_opening_id: number;
  name: string;
  email: string | null;
  status: "pending" | "screened" | "failed";
  score: number | null;
  recommendation: Recommendation | null;
  screening: Screening | null;
  error: string | null;
  decision: Decision | null;
  decided_at: string | null;
  created_at: string;
}

export interface Job {
  id: number;
  title: string;
  team: string;
  location: string;
  requirements: string[];
  nice_to_have: string[];
  candidates_count: number;
  pending_count: number;
}

export interface JobDetail extends Job {
  candidates: Candidate[];
}

export interface NewCandidate {
  name: string;
  email?: string;
  cv_text: string;
}

export interface Status {
  mode: "laravel" | "demo";
  notice: string | null;
}
