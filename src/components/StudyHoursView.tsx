import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Calendar,
  Clock,
  ExternalLink,
  Minus,
  Pause,
  PenLine,
  Play,
  Plus,
  RotateCcw,
  Star,
  Timer,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import type { AppState, StudyHoursLogEntry, Subject } from "../types";
import { getExamConfig } from "../data/examCatalog";

interface StudyHoursViewProps {
  state: AppState;
  onAddLog: (entry: Omit<StudyHoursLogEntry, "id" | "createdAt" | "totalMin">) => void;
  onDeleteLog: (id: string) => void;
}

type PeriodFilter = "today" | "week" | "month" | "all" | "custom";
type EntryMode = "direct" | "timer";
type SessionType = "lecture" | "practice" | "revision";

const TIMER_STORAGE_KEY = "padho_study_hours_live_timer_v1";

interface LiveStudyTimer {
  running: boolean;
  subject: Subject;
  sessionType: SessionType;
  elapsedSec: number;
  lastTickAt: number;
}

function readTimer(): LiveStudyTimer | null {
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LiveStudyTimer;
  } catch {
    return null;
  }
}

function saveTimer(t: LiveStudyTimer | null) {
  try {
    if (!t) window.localStorage.removeItem(TIMER_STORAGE_KEY);
    else window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(t));
  } catch {
    // ignore
  }
}

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
}

function formatFullDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

function formatHM(totalMin: number): string {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return [h, m, rem].map((v) => String(v).padStart(2, "0")).join(":");
}

const SUBJECT_ACTIVE_STYLE: Record<string, string> = {
  Physics: "border-sky-400/75 bg-sky-500/20 text-sky-200",
  Chemistry: "border-emerald-400/75 bg-emerald-500/20 text-emerald-200",
  Maths: "border-amber-400/75 bg-amber-500/20 text-amber-200",
  Biology: "border-pink-400/75 bg-pink-500/20 text-pink-200",
};

interface StepperRowProps {
  label: string;
  icon: React.ReactNode;
  hr: number;
  min: number;
  onChangeHr: (next: number) => void;
  onChangeMin: (next: number) => void;
}

const StepperRow: React.FC<StepperRowProps> = ({
  label,
  icon,
  hr,
  min,
  onChangeHr,
  onChangeMin,
}) => (
  <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-3.5 py-3">
    <div className="flex items-center gap-2 text-sm font-semibold text-white min-w-[92px]">
      {icon}
      <span>{label}</span>
    </div>
    <div className="flex items-center gap-2">
      {/* HR stepper */}
      <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 px-1.5 py-1">
        <button
          type="button"
          onClick={() => onChangeHr(Math.max(0, hr - 1))}
          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <div className="w-8 text-center leading-tight">
          <div className="font-mono-num text-xs font-bold text-white">{hr}</div>
          <div className="text-[8px] font-bold text-slate-500">HR</div>
        </div>
        <button
          type="button"
          onClick={() => onChangeHr(Math.min(18, hr + 1))}
          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      {/* MIN stepper */}
      <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/90 px-1.5 py-1">
        <button
          type="button"
          onClick={() => onChangeMin(Math.max(0, min - 5))}
          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <div className="w-8 text-center leading-tight">
          <div className="font-mono-num text-xs font-bold text-white">{min}</div>
          <div className="text-[8px] font-bold text-slate-500">MIN</div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (min >= 55) {
              onChangeHr(Math.min(18, hr + 1));
              onChangeMin(0);
            } else {
              onChangeMin(min + 5);
            }
          }}
          className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  </div>
);

export const StudyHoursView: React.FC<StudyHoursViewProps> = ({
  state,
  onAddLog,
  onDeleteLog,
}) => {
  const isHi = state.preferences.language === "hi";
  const examConfig = getExamConfig(state.preferences.examGoal);
  const subjects = examConfig.subjects.slice(0, 3);

  // Filters
  const [period, setPeriod] = useState<PeriodFilter>("today");
  const [customFrom, setCustomFrom] = useState<string>(() => isoDaysAgo(6));
  const [customTo, setCustomTo] = useState<string>(() => todayISO());
  const [subjectFilter, setSubjectFilter] = useState<Subject | "All">("All");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSubject, setModalSubject] = useState<Subject>(subjects[0] ?? "Physics");
  const [modalDate, setModalDate] = useState<string>(() => todayISO());
  const [entryMode, setEntryMode] = useState<EntryMode>("direct");

  // Direct Entry steppers
  const [lecHr, setLecHr] = useState(0);
  const [lecMin, setLecMin] = useState(0);
  const [pracHr, setPracHr] = useState(0);
  const [pracMin, setPracMin] = useState(0);
  const [revHr, setRevHr] = useState(0);
  const [revMin, setRevMin] = useState(0);

  // Live persistent Timer inside modal (Stopwatch + Countdown + Pop out)
  const [timerType, setTimerType] = useState<SessionType>(
    () => readTimer()?.sessionType ?? "lecture"
  );
  const [timerMode, setTimerMode] = useState<"stopwatch" | "countdown">("stopwatch");
  const [countdownTargetMin, setCountdownTargetMin] = useState<number>(45);
  const [poppedOut, setPoppedOut] = useState(false);
  const [timerRunning, setTimerRunning] = useState<boolean>(
    () => readTimer()?.running ?? false
  );
  const [timerElapsedSec, setTimerElapsedSec] = useState<number>(() => {
    const saved = readTimer();
    if (!saved) return 0;
    if (!saved.running) return saved.elapsedSec;
    return saved.elapsedSec + Math.max(0, Math.floor((Date.now() - saved.lastTickAt) / 1000));
  });
  const timerLastTickRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!timerRunning) return;
    timerLastTickRef.current = Date.now();
    const id = window.setInterval(() => {
      const now = Date.now();
      const delta = Math.floor((now - timerLastTickRef.current) / 1000);
      if (delta <= 0) return;
      timerLastTickRef.current += delta * 1000;
      setTimerElapsedSec((prev) => {
        const next = prev + delta;
        saveTimer({
          running: true,
          subject: modalSubject,
          sessionType: timerType,
          elapsedSec: next,
          lastTickAt: timerLastTickRef.current,
        });
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, modalSubject, timerType]);

  const countdownTotalSec = Math.max(60, countdownTargetMin * 60);
  const displayedTimerSec =
    timerMode === "countdown"
      ? Math.max(0, countdownTotalSec - timerElapsedSec)
      : timerElapsedSec;
  const timerRingProgress =
    timerMode === "countdown"
      ? Math.min(1, timerElapsedSec / countdownTotalSec)
      : Math.min(1, (timerElapsedSec % 3600) / 3600);

  const directTotalMin = lecHr * 60 + lecMin + pracHr * 60 + pracMin + revHr * 60 + revMin;

  const filteredLogs = useMemo(() => {
    const todayStr = todayISO();
    const weekStart = isoDaysAgo(6);
    const monthPrefix = todayStr.slice(0, 7);

    return state.studyHoursLogs.filter((log) => {
      if (subjectFilter !== "All" && log.subject !== subjectFilter) return false;
      if (period === "today" && log.date !== todayStr) return false;
      if (period === "week" && log.date < weekStart) return false;
      if (period === "month" && !log.date.startsWith(monthPrefix)) return false;
      if (period === "custom") {
        if (customFrom && log.date < customFrom) return false;
        if (customTo && log.date > customTo) return false;
      }
      return true;
    });
  }, [state.studyHoursLogs, subjectFilter, period, customFrom, customTo]);

  // All logs subject-filtered for 14-day & monthly trend charts
  const subjectScopedLogs = useMemo(
    () =>
      state.studyHoursLogs.filter(
        (l) => subjectFilter === "All" || l.subject === subjectFilter
      ),
    [state.studyHoursLogs, subjectFilter]
  );

  // KPI computations
  const kpi = useMemo(() => {
    const totalMin = filteredLogs.reduce((s, l) => s + l.totalMin, 0);
    const byDate: Record<string, number> = {};
    for (const l of subjectScopedLogs) {
      byDate[l.date] = (byDate[l.date] ?? 0) + l.totalMin;
    }
    const dayCountInPeriod = new Set(filteredLogs.map((l) => l.date)).size;
    const periodAvgMin = dayCountInPeriod > 0 ? totalMin / dayCountInPeriod : 0;

    const monthPrefix = todayISO().slice(0, 7);
    const monthLogs = subjectScopedLogs.filter((l) => l.date.startsWith(monthPrefix));
    const monthDays = Math.max(1, new Date().getDate());
    const monthTotalMin = monthLogs.reduce((s, l) => s + l.totalMin, 0);
    const monthAvgHours = monthTotalMin / 60 / monthDays;

    let bestDate = "";
    let bestMin = 0;
    for (const [d, m] of Object.entries(byDate)) {
      if (m > bestMin) {
        bestMin = m;
        bestDate = d;
      }
    }

    const activeDaysTotal = Object.keys(byDate).length;

    return {
      totalHours: (totalMin / 60).toFixed(1),
      avgHours: (periodAvgMin / 60).toFixed(1),
      monthAvgHours: monthAvgHours.toFixed(1),
      bestHours: (bestMin / 60).toFixed(1),
      bestDate: bestDate ? formatFullDate(bestDate) : "No logs yet",
      activeDaysTotal,
    };
  }, [filteredLogs, subjectScopedLogs]);

  // Chart 1: 14-day stacked bars
  const daily14 = useMemo(() => {
    const days: {
      iso: string;
      label: string;
      lecture: number;
      practice: number;
      revision: number;
      total: number;
    }[] = [];
    for (let i = 13; i >= 0; i--) {
      const iso = isoDaysAgo(i);
      const dayLogs = subjectScopedLogs.filter((l) => l.date === iso);
      const lecture = dayLogs.reduce((s, l) => s + l.lectureMin, 0) / 60;
      const practice = dayLogs.reduce((s, l) => s + l.practiceMin, 0) / 60;
      const revision = dayLogs.reduce((s, l) => s + l.revisionMin, 0) / 60;
      days.push({
        iso,
        label: formatShortDate(iso),
        lecture,
        practice,
        revision,
        total: lecture + practice + revision,
      });
    }
    return days;
  }, [subjectScopedLogs]);

  const maxDailyH = Math.max(1, ...daily14.map((d) => d.total));

  // Chart 2: Lecture / Practice / Revision split
  const split = useMemo(() => {
    const lec = filteredLogs.reduce((s, l) => s + l.lectureMin, 0);
    const prac = filteredLogs.reduce((s, l) => s + l.practiceMin, 0);
    const rev = filteredLogs.reduce((s, l) => s + l.revisionMin, 0);
    const tot = lec + prac + rev;
    return {
      lecPct: tot > 0 ? Math.round((lec / tot) * 100) : 0,
      pracPct: tot > 0 ? Math.round((prac / tot) * 100) : 0,
      revPct: tot > 0 ? Math.round((rev / tot) * 100) : 0,
      tot,
      lec,
      prac,
      rev,
    };
  }, [filteredLogs]);

  // Chart 3: Subject-wise hours
  const subjectBars = useMemo(() => {
    const list = subjects.map((sub) => {
      const mins = filteredLogs
        .filter((l) => l.subject === sub)
        .reduce((s, l) => s + l.totalMin, 0);
      return { subject: sub, hours: mins / 60 };
    });
    const max = Math.max(1, ...list.map((x) => x.hours));
    return { list, max };
  }, [filteredLogs, subjects]);

  // Chart 4: Monthly avg hours/day (last 6 months)
  const monthlyTrend = useMemo(() => {
    const now = new Date();
    const out: { label: string; avgH: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const prefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const mLogs = subjectScopedLogs.filter((l) => l.date.startsWith(prefix));
      const totalH = mLogs.reduce((s, l) => s + l.totalMin, 0) / 60;
      const daysLogged = new Set(mLogs.map((l) => l.date)).size;
      out.push({
        label: dt.toLocaleDateString("en-IN", { month: "short" }),
        avgH: daysLogged > 0 ? Math.round((totalH / daysLogged) * 10) / 10 : 0,
      });
    }
    return out;
  }, [subjectScopedLogs]);

  const maxMonthlyAvg = Math.max(1, ...monthlyTrend.map((m) => m.avgH));

  const openModal = () => {
    setModalDate(todayISO());
    setLecHr(0);
    setLecMin(0);
    setPracHr(0);
    setPracMin(0);
    setRevHr(0);
    setRevMin(0);
    setModalOpen(true);
  };

  const handleSaveDirect = () => {
    if (directTotalMin <= 0) return;
    onAddLog({
      date: modalDate || todayISO(),
      subject: modalSubject,
      lectureMin: lecHr * 60 + lecMin,
      practiceMin: pracHr * 60 + pracMin,
      revisionMin: revHr * 60 + revMin,
      source: "direct",
    });
    setModalOpen(false);
  };

  const handleSaveTimer = () => {
    const minutes = Math.max(1, Math.round(timerElapsedSec / 60));
    onAddLog({
      date: modalDate || todayISO(),
      subject: modalSubject,
      lectureMin: timerType === "lecture" ? minutes : 0,
      practiceMin: timerType === "practice" ? minutes : 0,
      revisionMin: timerType === "revision" ? minutes : 0,
      source: "timer",
    });
    setTimerRunning(false);
    setTimerElapsedSec(0);
    saveTimer(null);
    setModalOpen(false);
  };

  const toggleTimer = () => {
    if (timerRunning) {
      setTimerRunning(false);
      saveTimer({
        running: false,
        subject: modalSubject,
        sessionType: timerType,
        elapsedSec: timerElapsedSec,
        lastTickAt: Date.now(),
      });
    } else {
      timerLastTickRef.current = Date.now();
      setTimerRunning(true);
      saveTimer({
        running: true,
        subject: modalSubject,
        sessionType: timerType,
        elapsedSec: timerElapsedSec,
        lastTickAt: timerLastTickRef.current,
      });
    }
  };

  const resetTimer = () => {
    setTimerRunning(false);
    setTimerElapsedSec(0);
    saveTimer(null);
  };

  // Donut stroke math
  const r = 42;
  const circ = 2 * Math.PI * r;
  const lecLen = (split.lecPct / 100) * circ;
  const pracLen = (split.pracPct / 100) * circ;
  const revLen = (split.revPct / 100) * circ;

  return (
    <div className="relative mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 pb-28 space-y-5">
      {/* Header matching screenshot */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 border border-violet-400/35 text-violet-300">
            <Clock className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Study{" "}
            <span className="bg-gradient-to-r from-violet-300 to-fuchsia-400 bg-clip-text text-transparent">
              Hours
            </span>
          </h1>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-400 px-3.5 sm:px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-fuchsia-500/25 hover:brightness-110 transition-all shrink-0"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>{isHi ? "Log Hours" : "Log Hours"}</span>
        </button>
      </div>

      {/* Period Filter Pills + Subject Dropdown */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 pr-1 border-r border-slate-800">
            FILTER
          </span>
          {(
            [
              { id: "today", label: "Today" },
              { id: "week", label: "This Week" },
              { id: "month", label: "This Month" },
              { id: "all", label: "All Time" },
              { id: "custom", label: "Custom" },
            ] as { id: PeriodFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                period === tab.id
                  ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-[0_0_16px_rgba(129,140,248,0.45)]"
                  : "border border-slate-700/80 bg-slate-950/70 text-slate-300 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {period === "custom" && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-white"
            />
          </div>
        )}

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value as Subject | "All")}
          className="rounded-full border border-slate-700 bg-slate-950/90 px-4 py-1.5 text-xs font-semibold text-slate-200 focus:border-violet-400 focus:outline-none"
        >
          <option value="All">All Subjects</option>
          {subjects.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
      </div>

      {/* 2x2 Glowing KPI Cards matching screenshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-3xl border border-slate-800 bg-slate-950/85 p-4 sm:p-5 border-b-[3px] border-b-violet-400 shadow-[0_8px_24px_rgba(139,92,246,0.12)] space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <Clock className="h-5 w-5" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            TOTAL HOURS
          </div>
          <div className="font-mono-num text-3xl sm:text-4xl font-bold text-indigo-300">
            {kpi.totalHours}
            <span className="text-lg font-semibold text-indigo-300/80 ml-0.5">h</span>
          </div>
          <div className="text-[11px] text-slate-400">in selected period</div>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-950/85 p-4 sm:p-5 border-b-[3px] border-b-pink-400 shadow-[0_8px_24px_rgba(244,114,182,0.12)] space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-500/15 text-pink-300">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            AVG / DAY
          </div>
          <div className="font-mono-num text-3xl sm:text-4xl font-bold text-pink-300">
            {kpi.avgHours}
            <span className="text-lg font-semibold text-pink-300/80 ml-0.5">h</span>
          </div>
          <div className="text-[11px] text-slate-400">
            this month: {kpi.monthAvgHours}h/day
          </div>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-950/85 p-4 sm:p-5 border-b-[3px] border-b-emerald-400 shadow-[0_8px_24px_rgba(16,185,129,0.12)] space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Zap className="h-5 w-5" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            BEST DAY
          </div>
          <div className="font-mono-num text-3xl sm:text-4xl font-bold text-emerald-300">
            {kpi.bestHours}
            <span className="text-lg font-semibold text-emerald-300/80 ml-0.5">h</span>
          </div>
          <div className="text-[11px] text-slate-400">{kpi.bestDate}</div>
        </div>

        <div className="rounded-3xl border border-slate-800 bg-slate-950/85 p-4 sm:p-5 border-b-[3px] border-b-amber-400 shadow-[0_8px_24px_rgba(251,191,36,0.12)] space-y-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
            <Calendar className="h-5 w-5" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            ACTIVE DAYS
          </div>
          <div className="font-mono-num text-3xl sm:text-4xl font-bold text-amber-300">
            {kpi.activeDaysTotal}
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] text-slate-400">days logged</div>
            <div className="flex items-center gap-1">
              {daily14.map((d) => (
                <span
                  key={d.iso}
                  title={`${d.label}: ${d.total.toFixed(1)}h`}
                  className={`h-2 flex-1 rounded-sm ${
                    d.total > 0 ? "bg-amber-400" : "bg-slate-800"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Chart 1: DAILY HOURS (14 DAYS) Stacked */}
      <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
            <span className="h-2 w-2 rounded-full bg-indigo-400" />
            DAILY HOURS (14 DAYS)
          </div>
          <span className="text-[11px] text-slate-500">stacked by type</span>
        </div>

        <div className="relative h-48 flex items-end gap-1.5 pt-4 pb-6 border-b border-slate-800/80">
          {/* Y-axis reference labels */}
          <div className="hidden sm:flex flex-col justify-between h-full text-[10px] font-mono-num text-slate-500 pr-2 pb-1">
            <span>{maxDailyH.toFixed(1)}h</span>
            <span>{(maxDailyH * 0.5).toFixed(1)}h</span>
            <span>0h</span>
          </div>
          <div className="flex-1 grid grid-cols-14 gap-1 sm:gap-2 items-end h-full">
            {daily14.map((d) => {
              const lecH = (d.lecture / maxDailyH) * 100;
              const pracH = (d.practice / maxDailyH) * 100;
              const revH = (d.revision / maxDailyH) * 100;
              return (
                <div
                  key={d.iso}
                  title={`${d.label}: ${d.total.toFixed(1)}h (L:${d.lecture.toFixed(1)} P:${d.practice.toFixed(1)} R:${d.revision.toFixed(1)})`}
                  className="flex flex-col items-center justify-end h-full gap-1 group"
                >
                  <div className="w-full max-w-[18px] flex flex-col-reverse justify-start rounded-t-md overflow-hidden bg-slate-900/40 h-full">
                    {d.lecture > 0 && (
                      <div className="w-full bg-sky-400" style={{ height: `${lecH}%` }} />
                    )}
                    {d.practice > 0 && (
                      <div className="w-full bg-emerald-400" style={{ height: `${pracH}%` }} />
                    )}
                    {d.revision > 0 && (
                      <div className="w-full bg-violet-400" style={{ height: `${revH}%` }} />
                    )}
                  </div>
                  <span className="text-[9px] text-slate-500 -rotate-45 origin-top-left whitespace-nowrap mt-1">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
            Lecture
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
            Practice
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-violet-400" />
            Revision
          </span>
        </div>
      </div>

      {/* Charts 2 & 3 Grid: Split Breakdown + Subject-wise Hours */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* LECTURE / PRACTICE / REVISION */}
        <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <span className="h-2 w-2 rounded-full bg-indigo-400" />
              LECTURE / PRACTICE / REVISION
            </div>
            <span className="text-[11px] text-slate-500">split breakdown</span>
          </div>

          <div className="flex items-center justify-center py-2">
            <div className="relative h-36 w-36">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                <circle
                  cx="55"
                  cy="55"
                  r={r}
                  fill="none"
                  stroke="rgba(51,65,85,0.45)"
                  strokeWidth="12"
                />
                {split.tot > 0 && (
                  <>
                    <circle
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="12"
                      strokeDasharray={`${lecLen} ${circ}`}
                      strokeDashoffset={0}
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="12"
                      strokeDasharray={`${pracLen} ${circ}`}
                      strokeDashoffset={-lecLen}
                    />
                    <circle
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke="#a78bfa"
                      strokeWidth="12"
                      strokeDasharray={`${revLen} ${circ}`}
                      strokeDashoffset={-(lecLen + pracLen)}
                    />
                  </>
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono-num text-lg font-bold text-white">
                  {formatHM(split.tot)}
                </span>
                <span className="text-[10px] text-slate-400">total</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
              Lecture {split.lecPct}%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
              Practice {split.pracPct}%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-violet-400" />
              Revision {split.revPct}%
            </span>
          </div>
        </div>

        {/* SUBJECT-WISE HOURS */}
        <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <span className="h-2 w-2 rounded-full bg-indigo-400" />
              SUBJECT-WISE HOURS
            </div>
            <span className="text-[11px] text-slate-500">total per subject</span>
          </div>

          <div className="flex items-end justify-around h-44 pt-4 pb-2 border-b border-slate-800/80">
            {subjectBars.list.map((b) => {
              const pct = Math.max(b.hours > 0 ? 6 : 2, (b.hours / subjectBars.max) * 100);
              const color =
                b.subject === "Physics"
                  ? "bg-sky-400"
                  : b.subject === "Chemistry"
                  ? "bg-emerald-400"
                  : "bg-amber-400";
              return (
                <div key={b.subject} className="flex flex-col items-center gap-2 h-full justify-end w-20">
                  <span className="font-mono-num text-[11px] text-slate-300">
                    {b.hours.toFixed(1)}h
                  </span>
                  <div className="w-12 rounded-t-xl bg-slate-900/50 h-28 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-xl transition-all ${color}`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-300">{b.subject}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chart 4: MONTHLY AVG HOURS/DAY Trend */}
      <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
            <span className="h-2 w-2 rounded-full bg-indigo-400" />
            MONTHLY AVG HOURS/DAY
          </div>
          <span className="text-[11px] text-slate-500">trend over time</span>
        </div>

        <svg viewBox="0 0 420 120" className="w-full h-36">
          {[0, 0.5, 1].map((t) => {
            const y = 95 - t * 75;
            return (
              <g key={t}>
                <line x1="36" y1={y} x2="405" y2={y} stroke="#1e293b" strokeWidth="1" />
                <text x="6" y={y + 3} fontSize="9" fill="#64748b">
                  {(maxMonthlyAvg * t).toFixed(1)}h
                </text>
              </g>
            );
          })}
          {(() => {
            const pts = monthlyTrend.map((m, idx) => {
              const x = 58 + idx * 66;
              const y = 95 - (m.avgH / maxMonthlyAvg) * 75;
              return { x, y, ...m };
            });
            const poly = pts.map((p) => `${p.x},${p.y}`).join(" ");
            return (
              <>
                <polyline
                  points={poly}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {pts.map((p) => (
                  <g key={p.label}>
                    <circle cx={p.x} cy={p.y} r="4.5" fill="#e879f9" />
                    <text x={p.x} y="112" fontSize="9.5" fill="#94a3b8" textAnchor="middle">
                      {p.label}
                    </text>
                  </g>
                ))}
              </>
            );
          })()}
        </svg>
      </div>

      {/* Logged Sessions List */}
      {filteredLogs.length > 0 && (
        <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Recent Sessions ({filteredLogs.length})
          </div>
          <div className="divide-y divide-slate-800/80">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-white">
                      {log.subject}
                    </span>
                    <span className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                      {log.source === "timer" ? "Timer" : "Direct"}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {formatFullDate(log.date)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    L: {formatHM(log.lectureMin)} · P: {formatHM(log.practiceMin)} · R: {formatHM(log.revisionMin)}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num text-sm font-bold text-violet-300">
                    {formatHM(log.totalMin)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title="Delete entry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Floating Pink/Purple + FAB (always visible at z-50!) */}
      <button
        type="button"
        onClick={openModal}
        aria-label="Log Study Hours"
        className="fixed bottom-6 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-400 via-fuchsia-400 to-pink-400 text-white shadow-[0_8px_28px_rgba(217,70,239,0.55)] hover:scale-105 active:scale-95 transition-transform"
      >
        <Plus className="h-7 w-7 stroke-[2.5]" />
      </button>

      {/* Pop-out Compact Floating Timer Widget */}
      {poppedOut && !modalOpen && (
        <div className="fixed top-16 right-4 z-50 flex items-center gap-3 rounded-2xl border border-violet-400/50 bg-[#141422]/95 px-3.5 py-2.5 shadow-2xl backdrop-blur-md">
          <div className="leading-tight">
            <div className="text-[9px] font-bold uppercase tracking-wider text-violet-300">
              {modalSubject} · {timerType}
            </div>
            <div className="font-mono-num text-base font-bold text-white">
              {formatClock(displayedTimerSec)}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTimer}
            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
              timerRunning ? "bg-amber-400 text-slate-950" : "bg-violet-500 text-white"
            }`}
            title={timerRunning ? "Pause" : "Resume"}
          >
            {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setPoppedOut(false);
              setEntryMode("timer");
              setModalOpen(true);
            }}
            className="text-xs font-bold text-violet-300 hover:underline"
          >
            Open
          </button>
        </div>
      )}

      {/* Log Study Hours Modal (matches screenshot!) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-700/80 bg-[#14141d] p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-pink-400/35 bg-pink-500/15 text-pink-300">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Log Study Hours
                  </h2>
                  <p className="text-xs text-slate-400">
                    {isHi
                      ? "Aaj ki padhai track karo — har ghanta count hota hai"
                      : "Track today's grind — every hour counts"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Subject Pills */}
            <div className="grid grid-cols-3 gap-2">
              {subjects.map((sub) => {
                const active = modalSubject === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setModalSubject(sub)}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition-colors ${
                      active
                        ? SUBJECT_ACTIVE_STYLE[sub] ||
                          "border-sky-400/75 bg-sky-500/20 text-sky-200"
                        : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-white"
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>

            {/* Date Input */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                DATE
              </label>
              <input
                type="date"
                value={modalDate}
                onChange={(e) => setModalDate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm font-medium text-white focus:border-pink-400 focus:outline-none"
              />
            </div>

            {/* Direct Entry | Timer Segmented Toggle */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/90 p-1">
              <button
                type="button"
                onClick={() => setEntryMode("direct")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                  entryMode === "direct"
                    ? "border border-pink-400/50 bg-pink-500/20 text-pink-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                Direct Entry
              </button>
              <button
                type="button"
                onClick={() => setEntryMode("timer")}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all ${
                  entryMode === "timer"
                    ? "border border-violet-400/50 bg-violet-500/20 text-violet-200"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                Timer
              </button>
            </div>

            {entryMode === "direct" ? (
              <div className="space-y-2.5">
                <StepperRow
                  label="Lecture"
                  icon={<BookOpen className="h-4 w-4 text-sky-400" />}
                  hr={lecHr}
                  min={lecMin}
                  onChangeHr={setLecHr}
                  onChangeMin={setLecMin}
                />
                <StepperRow
                  label="Practice"
                  icon={<Star className="h-4 w-4 text-emerald-400" />}
                  hr={pracHr}
                  min={pracMin}
                  onChangeHr={setPracHr}
                  onChangeMin={setPracMin}
                />
                <StepperRow
                  label="Revision"
                  icon={<RotateCcw className="h-4 w-4 text-violet-400" />}
                  hr={revHr}
                  min={revMin}
                  onChangeHr={setRevHr}
                  onChangeMin={setRevMin}
                />

                <div className="flex justify-center pt-1">
                  <span className="rounded-full border border-slate-700 bg-slate-900/90 px-4 py-1 text-xs font-semibold text-slate-300 font-mono-num">
                    Total:{" "}
                    <strong className={directTotalMin > 0 ? "text-violet-300" : "text-slate-400"}>
                      {formatHM(directTotalMin)}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-700 bg-slate-900 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={directTotalMin <= 0}
                    onClick={handleSaveDirect}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-fuchsia-400 hover:brightness-110 disabled:opacity-45 py-3 text-sm font-bold text-slate-950 transition-all"
                  >
                    <Clock className="h-4 w-4" />
                    Log Hours
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Lecture / Practice / Revision pills matching screenshot */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "lecture", label: "Lecture", icon: <BookOpen className="h-3.5 w-3.5" /> },
                      { id: "practice", label: "Practice", icon: <Star className="h-3.5 w-3.5" /> },
                      { id: "revision", label: "Revision", icon: <RotateCcw className="h-3.5 w-3.5" /> },
                    ] as { id: SessionType; label: string; icon: React.ReactNode }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTimerType(item.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold transition-all ${
                        timerType === item.id
                          ? "border-violet-400/75 bg-violet-500/25 text-violet-100 shadow-[0_0_16px_rgba(139,92,246,0.28)]"
                          : "border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-white"
                      }`}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Circular Study Timer Card matching Screenshot_20261224-092557 */}
                <div className="rounded-3xl border border-violet-500/25 bg-gradient-to-b from-[#171525] to-[#11111a] p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                      <Clock className="h-3.5 w-3.5 text-violet-300" />
                      STUDY TIMER
                    </div>
                    <span className="rounded-full border border-violet-400/45 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
                      {timerMode === "countdown" ? "COUNTDOWN" : "STOPWATCH"}
                    </span>
                  </div>

                  {/* Countdown presets when Countdown mode active */}
                  {timerMode === "countdown" && !timerRunning && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      {[15, 25, 45, 60, 90, 120].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setCountdownTargetMin(m);
                            setTimerElapsedSec(0);
                          }}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono-num font-bold ${
                            countdownTargetMin === m
                              ? "border-violet-400 bg-violet-500/25 text-violet-200"
                              : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Glowing Circular Ring */}
                  <div className="flex items-center justify-center py-1">
                    <div className="relative h-44 w-44">
                      <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90">
                        <circle
                          cx="90"
                          cy="90"
                          r="78"
                          fill="none"
                          stroke="rgba(100,116,139,0.28)"
                          strokeWidth="7"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r="78"
                          fill="none"
                          stroke={timerRunning ? "#a78bfa" : "#6366f1"}
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 78}
                          strokeDashoffset={(1 - timerRingProgress) * (2 * Math.PI * 78)}
                          className="transition-all duration-500"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <div className="font-mono-num text-[26px] font-bold tracking-wider text-white">
                          {formatClock(displayedTimerSec)}
                        </div>
                        {timerRunning && (
                          <span className="mt-1 text-[10px] font-semibold text-violet-300">
                            {isHi ? "बैकग्राउंड में भी चलेगा" : "Runs in background"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Full-width Start / Pause button */}
                  <button
                    type="button"
                    onClick={toggleTimer}
                    className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold transition-all shadow-lg ${
                      timerRunning
                        ? "bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-amber-500/20"
                        : "bg-gradient-to-r from-indigo-400 via-violet-400 to-purple-400 text-white hover:brightness-110 shadow-violet-500/35"
                    }`}
                  >
                    {timerRunning ? (
                      <>
                        <Pause className="h-4 w-4 fill-current" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" /> Start
                      </>
                    )}
                  </button>

                  {/* Bottom controls row: Reset | Countdown | Pop out */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={resetTimer}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/90 text-slate-300 hover:text-white"
                        title="Reset Timer"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setTimerElapsedSec(0);
                          setTimerMode((m) => (m === "stopwatch" ? "countdown" : "stopwatch"));
                        }}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                          timerMode === "countdown"
                            ? "border-violet-400/70 bg-violet-500/20 text-violet-200"
                            : "border-slate-700/80 bg-slate-900/90 text-slate-300 hover:text-white"
                        }`}
                      >
                        <Timer className="h-3.5 w-3.5" />
                        {timerMode === "countdown" ? "Stopwatch" : "Countdown"}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPoppedOut(true);
                        setModalOpen(false);
                      }}
                      className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Pop out
                    </button>
                  </div>
                </div>

                {/* Footer Cancel / Log Session */}
                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-700 bg-slate-900 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={timerElapsedSec < 30}
                    onClick={handleSaveTimer}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-400 to-fuchsia-400 hover:brightness-110 disabled:opacity-45 py-3 text-sm font-bold text-slate-950 transition-all"
                  >
                    <Clock className="h-4 w-4" />
                    Log Session
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
