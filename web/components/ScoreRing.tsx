import type { Recommendation } from "@/lib/types";

const COLORS: Record<Recommendation, string> = { advance: "var(--green)", maybe: "var(--gold)", decline: "var(--crimson)" };

export function ScoreRing({ score, recommendation, size = 48 }: { score: number | null; recommendation: Recommendation | null; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const pct = score ?? 0;
  const color = recommendation ? COLORS[recommendation] : "var(--line)";
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={score === null ? "Not screened" : `Score ${score} of 100`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.3} fontWeight="700" fill="currentColor">
        {score === null ? "–" : score}
      </text>
    </svg>
  );
}

export function RecBadge({ recommendation }: { recommendation: Recommendation | null }) {
  if (!recommendation) return <span className="badge badge-pending">Awaiting screening</span>;
  const label = { advance: "AI: advance", maybe: "AI: maybe", decline: "AI: decline" }[recommendation];
  return <span className={`badge badge-${recommendation}`}>{label}</span>;
}
