import { bandLabel, type LeadScore } from "@/lib/score";

const bandClassName = {
  hot: "bg-hot-soft text-hot",
  warm: "bg-warm-soft text-warm",
  cold: "bg-cold-soft text-cold",
} as const;

const barClassName = {
  hot: "bg-hot",
  warm: "bg-warm",
  cold: "bg-cold",
} as const;

export function ScoreBadge({ score }: { score: LeadScore }) {
  return (
    <div className="flex items-end gap-3">
      <p className="text-5xl leading-none font-semibold text-navy tabular-nums tracking-tight">
        {score.score}
      </p>
      <p
        className={`mb-1 rounded-full px-2.5 py-1 text-xs font-medium tracking-wide uppercase ${bandClassName[score.band]}`}
      >
        {bandLabel[score.band]}
      </p>
    </div>
  );
}

export function ScoreFactors({ score }: { score: LeadScore }) {
  return (
    <ul className="space-y-3">
      {score.factors.map((factor) => (
        <li key={factor.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium">{factor.label}</span>
            <span className="tabular-nums text-muted">
              {factor.points}/{factor.max}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className={`h-full rounded-full ${barClassName[score.band]}`}
              style={{ width: `${(factor.points / factor.max) * 100}%` }}
            />
          </div>
          <p className="mt-1 text-sm leading-5 text-muted">{factor.reason}</p>
        </li>
      ))}
    </ul>
  );
}

export function ScoreDetail({ score }: { score: LeadScore }) {
  return (
    <div>
      <ScoreBadge score={score} />
      <p className="mt-3 text-sm leading-6 text-foreground">{score.explanation}</p>
      <div className="mt-4">
        <ScoreFactors score={score} />
      </div>
    </div>
  );
}
