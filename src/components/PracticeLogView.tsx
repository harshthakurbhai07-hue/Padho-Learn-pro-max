import React, { useMemo, useState } from "react";
import {
  Check,
  ClipboardCheck,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { AppState, PracticeLogEntry, Subject } from "../types";
import { getChaptersForExam, getExamConfig } from "../data/examCatalog";

interface PracticeLogViewProps {
  state: AppState;
  onAddLog: (entry: Omit<PracticeLogEntry, "id" | "createdAt">) => void;
  onDeleteLog: (id: string) => void;
}

type DateFilter = "today" | "7d" | "30d" | "all" | "custom";

const QUESTION_PRESETS = [10, 20, 30, 50, 75, 100, 150, 200];

const SUBJECT_ACTIVE_STYLE: Record<string, string> = {
  Physics: "border-sky-400/75 bg-sky-500/20 text-sky-200",
  Chemistry: "border-emerald-400/75 bg-emerald-500/20 text-emerald-200",
  Maths: "border-amber-400/75 bg-amber-500/20 text-amber-200",
  Biology: "border-pink-400/75 bg-pink-500/20 text-pink-200",
};

function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatReadableDate(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" });
}

export const PracticeLogView: React.FC<PracticeLogViewProps> = ({
  state,
  onAddLog,
  onDeleteLog,
}) => {
  const isHi = state.preferences.language === "hi";
  const examConfig = getExamConfig(state.preferences.examGoal);
  const subjects = examConfig.subjects;
  const allChapters = useMemo(
    () => getChaptersForExam(state.preferences.examGoal),
    [state.preferences.examGoal]
  );

  // Filters
  const [dateFilter, setDateFilter] = useState<DateFilter>("7d");
  const [customFrom, setCustomFrom] = useState<string>(() => todayISO());
  const [customTo, setCustomTo] = useState<string>(() => todayISO());
  const [subjectFilter, setSubjectFilter] = useState<Subject | "All">("All");
  const [chapterFilter, setChapterFilter] = useState<string>("All");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSubject, setModalSubject] = useState<Subject>(subjects[0] ?? "Physics");
  const [modalChapterId, setModalChapterId] = useState<string>("");
  const [modalDate, setModalDate] = useState<string>(() => todayISO());
  const [selectedQty, setSelectedQty] = useState<number | null>(null);
  const [customMode, setCustomMode] = useState(false);
  const [customQty, setCustomQty] = useState("");

  const modalChapters = useMemo(
    () => allChapters.filter((c) => c.subject === modalSubject),
    [allChapters, modalSubject]
  );

  const effectiveModalChapter = useMemo(() => {
    return modalChapters.find((c) => c.id === modalChapterId) ?? modalChapters[0];
  }, [modalChapters, modalChapterId]);

  const filterChapters = useMemo(() => {
    if (subjectFilter === "All") return allChapters;
    return allChapters.filter((c) => c.subject === subjectFilter);
  }, [allChapters, subjectFilter]);

  const filteredLogs = useMemo(() => {
    const now = new Date();
    const todayStr = todayISO();
    const d7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
      .toISOString()
      .slice(0, 10);
    const d30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29)
      .toISOString()
      .slice(0, 10);

    return state.practiceLogs.filter((log) => {
      if (subjectFilter !== "All" && log.subject !== subjectFilter) return false;
      if (chapterFilter !== "All" && log.chapterId !== chapterFilter) return false;
      if (dateFilter === "today" && log.date !== todayStr) return false;
      if (dateFilter === "7d" && log.date < d7) return false;
      if (dateFilter === "30d" && log.date < d30) return false;
      if (dateFilter === "custom") {
        if (customFrom && log.date < customFrom) return false;
        if (customTo && log.date > customTo) return false;
      }
      return true;
    });
  }, [state.practiceLogs, subjectFilter, chapterFilter, dateFilter, customFrom, customTo]);

  const stats = useMemo(() => {
    const totalQ = filteredLogs.reduce((s, l) => s + l.questionsCount, 0);
    const daySet = new Set(filteredLogs.map((l) => l.date));
    const activeDays = daySet.size;
    const bySub: Record<string, number> = {};
    for (const s of subjects) bySub[s] = 0;
    for (const l of filteredLogs) {
      bySub[l.subject] = (bySub[l.subject] ?? 0) + l.questionsCount;
    }
    const avgPerActive = activeDays > 0 ? Math.round(totalQ / activeDays) : 0;
    return { totalQ, activeDays, avgPerActive, bySub };
  }, [filteredLogs, subjects]);

  const effectiveSelectedCount = customMode
    ? Math.max(0, parseInt(customQty, 10) || 0)
    : selectedQty ?? 0;

  const openModal = () => {
    setModalSubject(subjects[0] ?? "Physics");
    setModalChapterId("");
    setModalDate(todayISO());
    setSelectedQty(null);
    setCustomMode(false);
    setCustomQty("");
    setModalOpen(true);
  };

  const handleSavePractice = () => {
    if (!effectiveModalChapter || effectiveSelectedCount <= 0) return;
    onAddLog({
      date: modalDate || todayISO(),
      subject: modalSubject,
      chapterId: effectiveModalChapter.id,
      chapterName: effectiveModalChapter.name,
      questionsCount: effectiveSelectedCount,
    });
    setModalOpen(false);
  };

  return (
    <div className="relative mx-auto w-full max-w-5xl px-4 py-5 sm:px-6 pb-28 space-y-5">
      {/* Header matching screenshot */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-400">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Practice{" "}
            <span className="bg-gradient-to-r from-fuchsia-400 to-pink-400 bg-clip-text text-transparent">
              Log
            </span>
          </h1>
        </div>
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-3.5 sm:px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/25 transition-colors shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{isHi ? "Log Practice" : "Log Practice"}</span>
        </button>
      </div>

      {/* Period Filter Pills + Subject & Chapter Dropdowns */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800 bg-slate-950/75 p-1.5 w-fit max-w-full overflow-x-auto">
          {(
            [
              { id: "today", label: isHi ? "Today" : "Today" },
              { id: "7d", label: isHi ? "Last 7 Days" : "Last 7 Days" },
              { id: "30d", label: isHi ? "Last 30 Days" : "Last 30 Days" },
              { id: "all", label: isHi ? "All Time" : "All Time" },
              { id: "custom", label: isHi ? "Custom" : "Custom" },
            ] as { id: DateFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDateFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                dateFilter === tab.id
                  ? "bg-slate-800 text-white shadow-inner border border-slate-700"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {dateFilter === "custom" && (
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

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value as Subject | "All");
              setChapterFilter("All");
            }}
            className="rounded-full border border-slate-700 bg-slate-950/90 px-4 py-1.5 text-xs font-semibold text-slate-200 focus:border-emerald-400 focus:outline-none"
          >
            <option value="All">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>

          <select
            value={chapterFilter}
            onChange={(e) => setChapterFilter(e.target.value)}
            className="max-w-[240px] rounded-full border border-slate-700 bg-slate-950/90 px-4 py-1.5 text-xs font-semibold text-slate-200 focus:border-emerald-400 focus:outline-none"
          >
            <option value="All">All Chapters</option>
            {filterChapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Empty State vs Populated Stats + List */}
      {filteredLogs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-800/70 bg-slate-950/40 px-6 py-20 text-center space-y-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-300 shadow-[0_0_30px_rgba(217,70,239,0.2)]">
            <ClipboardCheck className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-sm">
            <h2 className="font-display text-2xl font-bold text-white">
              {isHi ? "Abhi koi practice log nahi hai" : "No practice logged yet"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              {isHi
                ? "Neeche + icon dabao aur apne solved questions 2 second mein track karo."
                : "Tap the + button below to track the questions you just solved — it takes about two seconds."}
            </p>
          </div>
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 px-6 py-3 text-sm font-bold text-white shadow-[0_8px_28px_rgba(139,92,246,0.4)] hover:brightness-110 transition-all"
          >
            <Plus className="h-4 w-4" />
            {isHi ? "Pehli Practice Log Karo" : "Log Your First Practice"}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 border-b-2 border-b-emerald-400">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                TOTAL QUESTIONS
              </div>
              <div className="font-mono-num text-3xl font-bold text-emerald-300 mt-1">
                {stats.totalQ.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {isHi ? "selected period mein" : "in selected period"}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4 border-b-2 border-b-violet-400">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                AVG / ACTIVE DAY
              </div>
              <div className="font-mono-num text-3xl font-bold text-violet-300 mt-1">
                {stats.avgPerActive}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {isHi ? "questions per day" : "questions per day"}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-2xl border border-slate-800 bg-slate-950/80 p-4 border-b-2 border-b-amber-400">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                ACTIVE DAYS
              </div>
              <div className="font-mono-num text-3xl font-bold text-amber-300 mt-1">
                {stats.activeDays}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {filteredLogs.length} entries logged
              </div>
            </div>
          </div>

          {/* Subject Breakdown */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Subject Breakdown
            </div>
            <div className="space-y-2.5">
              {subjects.map((sub) => {
                const count = stats.bySub[sub] ?? 0;
                const pct = stats.totalQ > 0 ? Math.round((count / stats.totalQ) * 100) : 0;
                const barColor =
                  sub === "Physics"
                    ? "bg-sky-400"
                    : sub === "Chemistry"
                    ? "bg-emerald-400"
                    : "bg-amber-400";
                return (
                  <div key={sub} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{sub}</span>
                      <span className="font-mono-num text-slate-300">
                        {count} Qs ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Logged Entries List */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Logged Sessions ({filteredLogs.length})
            </div>
            <div className="divide-y divide-slate-800/80">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-white truncate">
                        {log.chapterName}
                      </span>
                      <span className="rounded-md border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {log.subject}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatReadableDate(log.date)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-sm font-bold text-emerald-300">
                      +{log.questionsCount} Qs
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(log.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                      title="Delete log"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Floating Green + FAB (matches screenshot!) */}
      <button
        type="button"
        onClick={openModal}
        aria-label="Log Practice"
        className="fixed bottom-6 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-slate-950 shadow-[0_8px_28px_rgba(16,185,129,0.5)] hover:scale-105 active:scale-95 transition-transform"
      >
        <Plus className="h-7 w-7 stroke-[2.5]" />
      </button>

      {/* Log Practice Modal (matches screenshot!) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-slate-700/80 bg-[#14141d] p-5 sm:p-6 space-y-5 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-400">
                  <ClipboardCheck className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Log Practice
                  </h2>
                  <p className="text-xs text-slate-400">
                    {isHi
                      ? "Kitne sawaal abhi solve kiye, track karo"
                      : "Track the questions you just worked through"}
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
              {subjects.slice(0, 3).map((sub) => {
                const active = modalSubject === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => {
                      setModalSubject(sub);
                      setModalChapterId("");
                    }}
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

            {/* Chapter Dropdown */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                CHAPTER
              </label>
              <select
                value={effectiveModalChapter?.id ?? ""}
                onChange={(e) => setModalChapterId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-3 text-sm font-medium text-white focus:border-emerald-400 focus:outline-none"
              >
                {modalChapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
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
                className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3.5 py-3 text-sm font-medium text-white focus:border-emerald-400 focus:outline-none"
              />
            </div>

            {/* Questions Solved Quick Presets */}
            <div className="space-y-2.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                QUESTIONS SOLVED
              </label>
              <div className="grid grid-cols-4 gap-2">
                {QUESTION_PRESETS.map((qty) => {
                  const active = !customMode && selectedQty === qty;
                  return (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => {
                        setCustomMode(false);
                        setSelectedQty(qty);
                      }}
                      className={`rounded-xl border py-2.5 font-mono-num text-sm font-bold transition-all ${
                        active
                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-inner"
                          : "border-slate-700/80 bg-slate-900/80 text-white hover:border-slate-500"
                      }`}
                    >
                      {qty}
                    </button>
                  );
                })}
              </div>

              {/* + Custom amount */}
              {!customMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setCustomMode(true);
                    setSelectedQty(null);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-600 bg-transparent py-2.5 text-xs font-semibold text-slate-300 hover:border-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Custom amount
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    autoFocus
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                    placeholder="Enter questions solved (e.g. 45)"
                    className="flex-1 rounded-xl border border-emerald-400/70 bg-slate-900 px-3.5 py-2.5 font-mono-num text-sm text-white placeholder:text-slate-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCustomMode(false);
                      setCustomQty("");
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-slate-300"
                  >
                    Presets
                  </button>
                </div>
              )}

              <div className="flex justify-center pt-1">
                <span className="rounded-full border border-slate-700 bg-slate-900/80 px-4 py-1 text-xs font-semibold text-slate-300 font-mono-num">
                  Selected:{" "}
                  <strong className={effectiveSelectedCount > 0 ? "text-emerald-300" : "text-slate-500"}>
                    {effectiveSelectedCount > 0 ? `${effectiveSelectedCount} Qs` : "—"}
                  </strong>
                </span>
              </div>
            </div>

            {/* Footer */}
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
                disabled={effectiveSelectedCount <= 0 || !effectiveModalChapter}
                onClick={handleSavePractice}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 py-3 text-sm font-bold text-slate-950 transition-colors"
              >
                <Check className="h-4 w-4 stroke-[2.5]" />
                Log Practice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
