import React from "react";
import { GraduationCap, Info } from "lucide-react";
import type { ExamType } from "../types";
import type { RankEstimate } from "../utils/rankEstimator";
import { predictCollegesForExam } from "../utils/collegePredictor";

interface CollegePredictionCardProps {
  exam: ExamType;
  estimate: RankEstimate;
  isHi?: boolean;
  compact?: boolean;
}

const TIER_STYLES: Record<string, string> = {
  Dream: "border-violet-400/40 bg-violet-500/15 text-violet-200",
  Realistic: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
  Safe: "border-sky-400/40 bg-sky-500/15 text-sky-200",
  Backup: "border-amber-400/40 bg-amber-500/15 text-amber-200",
};

export const CollegePredictionCard: React.FC<CollegePredictionCardProps> = ({
  exam,
  estimate,
  isHi = false,
  compact = false,
}) => {
  const result = predictCollegesForExam(exam, estimate);

  return (
    <div className="rounded-2xl border border-sky-500/30 bg-slate-950/70 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              estimate.qualified
                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                : "bg-amber-500/15 text-amber-300 border border-amber-500/35"
            }`}
          >
            <GraduationCap className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              {exam === "advanced"
                ? isHi
                  ? "EXPECTED IIT COLLEGE & BRANCH"
                  : "EXPECTED IIT COLLEGE & BRANCH"
                : isHi
                ? "EXPECTED NIT / IIIT / COLLEGE & BRANCH"
                : "EXPECTED NIT / IIIT / COLLEGE & BRANCH"}
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-white leading-snug">
              {isHi ? result.headlineHi : result.headline}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {isHi ? result.summaryHi : result.summary}
            </p>
          </div>
        </div>
        <span className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono-num text-xs font-bold text-white shrink-0">
          {estimate.airText}
        </span>
      </div>

      <div
        className={`grid grid-cols-1 gap-2.5 ${
          compact ? "sm:grid-cols-2" : "md:grid-cols-3"
        }`}
      >
        {result.colleges.map((item) => (
          <div
            key={item.college}
            className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-xs sm:text-sm text-white leading-tight">
                {item.college}
              </div>
              <span
                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold shrink-0 ${
                  TIER_STYLES[item.tier] || TIER_STYLES.Safe
                }`}
              >
                {item.tier}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.branches.map((branch) => (
                <span
                  key={branch}
                  className="rounded-md border border-slate-700/80 bg-slate-950/70 px-2 py-0.5 text-[11px] text-slate-200"
                >
                  {branch}
                </span>
              ))}
            </div>
            <div className="text-[10px] font-mono-num text-slate-400">
              {item.cutoffHint}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1.5 text-[10px] text-slate-400 pt-0.5">
        <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        <span>{isHi ? result.disclaimerHi : result.disclaimer}</span>
      </div>
    </div>
  );
};
