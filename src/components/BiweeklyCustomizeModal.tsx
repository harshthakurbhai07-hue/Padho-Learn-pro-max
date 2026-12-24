import React, { useMemo, useState } from "react";
import { Check, Search, SlidersHorizontal, X } from "lucide-react";
import type { BiweeklyTestConfig, ExamType, Subject } from "../types";
import { ALL_CHAPTERS } from "../data/syllabusData";

interface BiweeklyCustomizeModalProps {
  open: boolean;
  config: BiweeklyTestConfig;
  isHi: boolean;
  onClose: () => void;
  onSave: (patch: Partial<BiweeklyTestConfig>) => void;
  onSaveAndStart: (patch: Partial<BiweeklyTestConfig>) => void;
}

export const BiweeklyCustomizeModal: React.FC<BiweeklyCustomizeModalProps> = ({
  open,
  config,
  isHi,
  onClose,
  onSave,
  onSaveAndStart,
}) => {
  const [title, setTitle] = useState(config.title);
  const [exam, setExam] = useState<ExamType>(config.exam);
  const [scheduledDate, setScheduledDate] = useState(config.scheduledDate);
  const [totalQuestions, setTotalQuestions] = useState(config.totalQuestions);
  const [durationMinutes, setDurationMinutes] = useState(config.durationMinutes);
  const [markingCorrect, setMarkingCorrect] = useState(config.markingCorrect);
  const [markingWrong, setMarkingWrong] = useState(config.markingWrong);
  const [chapterIds, setChapterIds] = useState<string[]>(config.chapterIds);
  const [subjectFilter, setSubjectFilter] = useState<Subject | "All">("All");
  const [search, setSearch] = useState("");

  const visibleChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_CHAPTERS.filter((c) => {
      if (subjectFilter !== "All" && c.subject !== subjectFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.subject.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [subjectFilter, search]);

  if (!open) return null;

  const toggleChapter = (id: string) => {
    setChapterIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const buildPatch = (): Partial<BiweeklyTestConfig> => ({
    title: title.trim() || "15-Day Biweekly Test",
    exam,
    scheduledDate,
    totalQuestions: Math.max(5, Math.min(180, Number(totalQuestions) || 30)),
    durationMinutes: Math.max(10, Math.min(240, Number(durationMinutes) || 60)),
    markingCorrect: Number(markingCorrect) || 4,
    markingWrong: Number(markingWrong),
    chapterIds: chapterIds.length > 0 ? chapterIds : config.chapterIds,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-label="Customize 15-Day Biweekly Test"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-sky-400/40 bg-[#0b1220] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {isHi ? "15-दिन का बायवीकली टेस्ट कस्टमाइज़ करें" : "Customize 15-Day Biweekly Test"}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isHi
                  ? "चैप्टर्स, समय, सवालों की संख्या, मार्किंग और तारीख बदलें।"
                  : "Pick syllabus chapters, exam pattern, question count, timer & date."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-400">
                {isHi ? "टेस्ट का नाम" : "Test Title"}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">
                {isHi ? "परीक्षा पैटर्न" : "Exam Pattern"}
              </label>
              <select
                value={exam}
                onChange={(e) => setExam(e.target.value as ExamType)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="main">JEE Main (MCQ + Numerical)</option>
                <option value="advanced">JEE Advanced (Single / Multi / Num)</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-400">
                {isHi ? "टेस्ट की तारीख" : "Scheduled Date"}
              </label>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">
                {isHi ? "प्रश्नों की संख्या" : "Questions"}
              </label>
              <select
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                {[10, 15, 20, 25, 30, 45, 54, 60, 75].map((n) => (
                  <option key={n} value={n}>
                    {n} Questions
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-400">
                {isHi ? "समय (मिनट)" : "Duration (Minutes)"}
              </label>
              <input
                type="number"
                min={10}
                max={240}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 60)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">
                {isHi ? "सही उत्तर के अंक" : "Correct Marks (+)"}
              </label>
              <select
                value={markingCorrect}
                onChange={(e) => setMarkingCorrect(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value={4}>+4 Marks</option>
                <option value={3}>+3 Marks</option>
                <option value={2}>+2 Marks</option>
                <option value={1}>+1 Mark</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-400">
                {isHi ? "गलत उत्तर पर नेगेटिव" : "Negative Marks (−)"}
              </label>
              <select
                value={markingWrong}
                onChange={(e) => setMarkingWrong(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value={-1}>−1 Mark</option>
                <option value={-2}>−2 Marks (Advanced style)</option>
                <option value={0}>0 (No negative)</option>
              </select>
            </div>
          </div>

          {/* Chapter Selection */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(["All", "Physics", "Chemistry", "Maths"] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubjectFilter(sub)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold border ${
                      subjectFilter === sub
                        ? "btn-accent border-transparent"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-sky-400">{chapterIds.length} selected</span>
                <button
                  type="button"
                  onClick={() => setChapterIds([])}
                  className="text-rose-400 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isHi ? "चैप्टर खोजें..." : "Search chapters..."}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 pl-9 pr-3 py-2 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
              {visibleChapters.map((c) => {
                const checked = chapterIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleChapter(c.id)}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs ${
                      checked
                        ? "border-sky-400/60 bg-sky-500/15 text-white"
                        : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        checked
                          ? "border-sky-400 bg-sky-400 text-slate-950"
                          : "border-slate-600"
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {c.subject.slice(0, 3)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 px-5 py-3.5 bg-[#090f1b]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            {isHi ? "रद्द करें" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(buildPatch());
              onClose();
            }}
            className="rounded-xl border border-sky-400/60 bg-sky-500/15 px-4 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25"
          >
            {isHi ? "सिर्फ़ सेव करें" : "Save Settings"}
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveAndStart(buildPatch());
              onClose();
            }}
            className="rounded-xl btn-accent px-5 py-2 text-xs font-bold"
          >
            {isHi ? "सेव करें और टेस्ट शुरू करें" : "Save & Start Test"}
          </button>
        </div>
      </div>
    </div>
  );
};
