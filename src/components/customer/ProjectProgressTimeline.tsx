import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  getProjectProgressStageMeta,
  resolveTenStageTimeline,
} from '../../lib/customerPortalDomain';

export function ProjectProgressTimeline({
  stage,
  progressPct,
  paymentPaid,
  compact = false,
}: {
  stage: string;
  progressPct?: number;
  paymentPaid?: boolean;
  compact?: boolean;
}) {
  const activeMeta = getProjectProgressStageMeta(stage);
  const steps = resolveTenStageTimeline(stage, paymentPaid);
  const pct =
    typeof progressPct === 'number'
      ? Math.max(0, Math.min(100, progressPct))
      : activeMeta.progressPct;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#141414]">
          Tahap: <span className="font-semibold text-[#141414]">{activeMeta.label}</span>
        </span>
        <span className="font-mono font-semibold tabular-nums text-[#6B1D2A]">
          {pct}%
        </span>
      </div>

      <div className="h-1.5 w-full rounded-none bg-[#E8E3DA] overflow-hidden">
        <div
          className="h-full rounded-none bg-[#141414] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <ol
        aria-label="Timeline progres pekerjaan 10 tahap"
        className={
          compact
            ? 'grid grid-cols-2 sm:grid-cols-5 gap-1.5'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-px bg-[#D8D2C8] border border-[#D8D2C8]'
        }
      >
        {steps.map((step) => {
          const isDone = step.status === 'COMPLETED';
          const isCurrent = step.status === 'CURRENT';

          return (
            <li
              key={step.id}
              className={`rounded-none px-2.5 py-2 transition-colors ${
                compact ? 'border px-2.5 py-1.5' : ''
              } ${
                isDone
                  ? 'border-[#D8D2C8] bg-[#E8E3DA]/70 text-[#141414]'
                  : isCurrent
                    ? 'border-[#141414] bg-[#141414] text-[#F7F5F0]'
                    : 'border-[#D8D2C8] bg-[#FFFFFF] text-[#5C5855]'
              }`}
            >
              <div className="flex items-center gap-1 text-[11px] font-semibold">
                {isDone && <CheckCircle2 className="h-3 w-3 shrink-0 text-[#1E4D3B]" />}
                <span className="font-mono shrink-0">{step.order}.</span>
                <span className={compact ? 'whitespace-nowrap truncate' : 'truncate'}>
                  {step.label}
                </span>
              </div>
              {!compact && (
                <p
                  className={`text-[10px] leading-snug mt-1 ${
                    isCurrent ? 'text-[#F7F5F0]/80' : 'text-[#5C5855]'
                  }`}
                >
                  {step.description}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
