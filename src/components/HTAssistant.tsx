import React, { useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import type {
  AccentTheme,
  AppLanguage,
  AppState,
  BiweeklyTestConfig,
  ChapterStatus,
  CustomTestPaper,
  CustomTheoryEntry,
  DailyTask,
  ExamGoal,
  ExamType,
  Flashcard,
  FlashcardKind,
  MistakeEntry,
  QuestionItem,
  RouteId,
  Subject,
  TargetExamYear,
  UserPreferences,
  ViewStyle,
} from "../types";
import { ALL_CHAPTERS } from "../data/syllabusData";
import { extractApiError, isMissingBackendResponse } from "../utils/errorText";
import { runLocalHTFallback } from "../utils/localHTEngine";

export interface HTAction {
  type:
    | "navigate"
    | "open_customize"
    | "start_focus"
    | "pause_focus"
    | "add_task"
    | "delete_task"
    | "set_language"
    | "set_accent"
    | "set_target_year"
    | "update_preferences"
    | "add_flashcard"
    | "delete_flashcard"
    | "save_theory"
    | "upsert_paper"
    | "delete_paper"
    | "update_biweekly_test"
    | "set_chapter_status"
    | "add_mistake"
    | "add_custom_subject";
  target?: string;
  value?: string;
  subject?: string;
  label?: string;
  payload?: Record<string, unknown>;
}

interface HTMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  imagePreview?: string;
  action?: HTAction;
  actions?: HTAction[];
  actionLabels?: string[];
  actionApplied?: boolean;
  time: string;
}

interface HTAssistantProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: AppState;
  activeRoute: RouteId;
  focusRunning: boolean;
  onNavigate: (route: RouteId) => void;
  onOpenCustomize: () => void;
  onSetFocusRunning: (running: boolean) => void;
  onAddTask: (text: string, subject?: DailyTask["subject"]) => void;
  onDeleteTask: (id: string) => void;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeAccent: (accent: AccentTheme) => void;
  onChangeTargetYear: (year: TargetExamYear) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onAddFlashcard: (card: Omit<Flashcard, "id" | "index">) => void;
  onDeleteFlashcard: (idOrFront: string) => void;
  onSaveTheory: (entry: Omit<CustomTheoryEntry, "id" | "updatedAt">) => void;
  onUpsertPaper: (paper: Omit<CustomTestPaper, "createdAt">) => void;
  onDeletePaper: (idOrTitle: string) => void;
  onUpdateBiweeklyTest: (patch: Partial<BiweeklyTestConfig>) => void;
  onSetChapterStatus: (chapterId: string, status: ChapterStatus) => void;
  onAddMistake: (entry: Omit<MistakeEntry, "id" | "createdAt">) => void;
  onAddCustomSubject: (name: string, color: string) => void;
}

function findChapterByQuery(query?: string) {
  if (!query || !query.trim()) return undefined;
  const q = query.trim().toLowerCase();
  return (
    ALL_CHAPTERS.find((c) => c.id.toLowerCase() === q) ||
    ALL_CHAPTERS.find((c) => c.name.toLowerCase() === q) ||
    ALL_CHAPTERS.find((c) => c.name.toLowerCase().includes(q)) ||
    ALL_CHAPTERS.find((c) => q.includes(c.name.toLowerCase()))
  );
}

const VALID_SUBJECTS = new Set<string>(["Physics", "Chemistry", "Maths"]);
const VALID_KINDS = new Set<string>([
  "Definition",
  "Concept",
  "Using a formula",
  "Exception",
  "Exam trap",
]);
const VALID_STATUSES = new Set<string>(["Not Done", "Ongoing", "Done", "Revise"]);
const VALID_REASONS = new Set<string>([
  "Conceptual",
  "Silly error",
  "Formula forgot",
  "Time pressure",
]);
const VALID_GOALS = new Set<string>([
  "JEE Main + Advanced",
  "JEE Main",
  "JEE Advanced",
  "NEET UG",
  "CUET",
  "Class 11 / 12 Boards",
  "Class 10th Boards",
  "Foundation (Olympiad / NTSE)",
]);

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

// Custom Robotic Mascot SVG for HT
export const HTRobotIcon: React.FC<{
  mood?: "idle" | "thinking" | "listening" | "speaking";
  className?: string;
}> = ({ mood = "idle", className = "h-8 w-8" }) => {
  const eyeColor =
    mood === "listening"
      ? "#34d399"
      : mood === "thinking"
      ? "#fbbf24"
      : mood === "speaking"
      ? "#38bdf8"
      : "#c8f52e";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Antenna */}
      <line x1="32" y1="6" x2="32" y2="15" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
      <circle
        cx="32"
        cy="6"
        r="4"
        fill={eyeColor}
        className={mood === "thinking" || mood === "listening" ? "animate-ping" : ""}
      />
      <circle cx="32" cy="6" r="3.5" fill={eyeColor} />

      {/* Side ear pods */}
      <rect x="4" y="27" width="7" height="16" rx="3.5" fill="#334155" stroke={eyeColor} strokeWidth="1.5" />
      <rect x="53" y="27" width="7" height="16" rx="3.5" fill="#334155" stroke={eyeColor} strokeWidth="1.5" />

      {/* Robot head chassis */}
      <rect
        x="11"
        y="16"
        width="42"
        height="36"
        rx="13"
        fill="#0f172a"
        stroke="#64748b"
        strokeWidth="2.5"
      />
      {/* Highlight rim */}
      <path
        d="M20 20H44"
        stroke="#cbd5e1"
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Visor screen */}
      <rect x="17" y="24" width="30" height="18" rx="7" fill="#020617" stroke={eyeColor} strokeOpacity="0.45" strokeWidth="1.2" />

      {/* Expressive eyes */}
      {mood === "thinking" ? (
        <>
          <circle cx="25" cy="33" r="3" fill={eyeColor} className="animate-pulse" />
          <circle cx="32" cy="33" r="2.2" fill={eyeColor} fillOpacity="0.6" className="animate-pulse" />
          <circle cx="39" cy="33" r="3" fill={eyeColor} className="animate-pulse" />
        </>
      ) : mood === "listening" ? (
        <>
          <rect x="22" y="28" width="4" height="10" rx="2" fill={eyeColor} />
          <rect x="30" y="26" width="4" height="14" rx="2" fill={eyeColor} />
          <rect x="38" y="28" width="4" height="10" rx="2" fill={eyeColor} />
        </>
      ) : (
        <>
          <rect x="22" y="29" width="6" height="8" rx="3" fill={eyeColor} />
          <rect x="36" y="29" width="6" height="8" rx="3" fill={eyeColor} />
          <circle cx="24" cy="31" r="1.4" fill="#ffffff" fillOpacity="0.85" />
          <circle cx="38" cy="31" r="1.4" fill="#ffffff" fillOpacity="0.85" />
        </>
      )}

      {/* Friendly mouth bar */}
      <path
        d={
          mood === "speaking"
            ? "M25 46C28 49 36 49 39 46"
            : "M26 46H38"
        }
        stroke={eyeColor}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Neck / base */}
      <rect x="23" y="52" width="18" height="5" rx="2.5" fill="#334155" />
    </svg>
  );
};

export const HTAssistant: React.FC<HTAssistantProps> = ({
  open,
  onOpenChange,
  state,
  activeRoute,
  focusRunning,
  onNavigate,
  onOpenCustomize,
  onSetFocusRunning,
  onAddTask,
  onDeleteTask,
  onChangeLanguage,
  onChangeAccent,
  onChangeTargetYear,
  onUpdatePreferences,
  onAddFlashcard,
  onDeleteFlashcard,
  onSaveTheory,
  onUpsertPaper,
  onDeletePaper,
  onUpdateBiweeklyTest,
  onSetChapterStatus,
  onAddMistake,
  onAddCustomSubject,
}) => {
  const { preferences } = state;
  const isHi = preferences.language === "hi";
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string>("");
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [imagePreview, setImagePreview] = useState<string>("");

  // Draggable HT AI launcher position (persisted in localStorage, defaults safely above + FABs)
  const FAB_SIZE = 64;
  const FAB_POS_KEY = "padho_ht_fab_pos_v1";
  const getClampedPos = (x: number, y: number) => {
    const maxX = Math.max(8, (typeof window !== "undefined" ? window.innerWidth : 400) - FAB_SIZE - 8);
    const maxY = Math.max(8, (typeof window !== "undefined" ? window.innerHeight : 800) - FAB_SIZE - 8);
    return {
      x: Math.min(maxX, Math.max(8, x)),
      y: Math.min(maxY, Math.max(8, y)),
    };
  };
  const [fabPos, setFabPos] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = window.localStorage.getItem(FAB_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number };
        if (
          parsed &&
          typeof parsed.x === "number" &&
          typeof parsed.y === "number" &&
          Number.isFinite(parsed.x) &&
          Number.isFinite(parsed.y)
        ) {
          return getClampedPos(parsed.x, parsed.y);
        }
      }
    } catch {
      // ignore storage errors
    }
    const vw = typeof window !== "undefined" ? window.innerWidth : 400;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    return { x: Math.max(8, vw - FAB_SIZE - 16), y: Math.max(8, vh - FAB_SIZE - 96) };
  });
  const [isDraggingFab, setIsDraggingFab] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const fabPosRef = useRef(fabPos);
  fabPosRef.current = fabPos;
  const suppressClickRef = useRef(false);

  useEffect(() => {
    const onResize = () => {
      setFabPos((prev) => getClampedPos(prev.x, prev.y));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: fabPosRef.current.x,
      originY: fabPosRef.current.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
      setIsDraggingFab(true);
    }
    if (d.moved) {
      const next = getClampedPos(d.originX + dx, d.originY + dy);
      fabPosRef.current = next;
      setFabPos(next);
    }
  };

  const handleFabPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (d.moved) {
      suppressClickRef.current = true;
      try {
        window.localStorage.setItem(FAB_POS_KEY, JSON.stringify(fabPosRef.current));
      } catch {
        // ignore storage errors
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }
    setIsDraggingFab(false);
    dragRef.current = null;
  };
  const [messages, setMessages] = useState<HTMessage[]>(() => [
    {
      id: "ht-welcome",
      role: "assistant",
      text: isHi
        ? `Hey ${preferences.studentName || "dost"}! Main HT hoon — super-fast aur pure app ko control karne ke liye ready! Bolkar ya likhkar app ko English/Hinglish mein switch karo, ya kisi bhi bhasha (Hindi, Marathi, Punjabi, Bengali, Tamil, Gujarati, English) mein jawaab maango!`
        : `Hey ${preferences.studentName || "friend"}! I'm HT — super-fast with FULL control of your app! Switch the app between English & Hinglish by voice or text, ask me to reply in ANY language, add flashcards/theory, create test papers, or update your 15-day biweekly test!`,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, loading, open]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const quickChips = isHi
    ? [
        { label: "+ फ़्लैशकार्ड जोड़ो", prompt: "JEE Advanced Electrostatics के लिए 2 नए फ़्लैशकार्ड जोड़ो" },
        { label: "+ थ्योरी लिखो", prompt: "Electrostatics की एक छोटी क्रिस्प थ्योरी नोट और मुख्य फ़ॉर्मूला जोड़ो" },
        { label: "+ टेस्ट पेपर बनाओ", prompt: "JEE Main Electrostatics और Capacitors का 5 सवालों वाला कस्टम टेस्ट पेपर बनाओ" },
        { label: "Biweekly सेट करो", prompt: "15-दिन का बायवीकली टेस्ट 30 सवाल 60 मिनट JEE Main Electrostatics और Mole Concept पर अपडेट करो" },
        { label: "Focus शुरू करो", prompt: "Focus timer शुरू करो" },
        { label: "Test Series खोलो", prompt: "Test Series खोलो" },
      ]
    : [
        { label: "+ Add Flashcards", prompt: "Add 2 new JEE Advanced flashcards for Electrostatics" },
        { label: "+ Add Theory", prompt: "Add a crisp theory note with formula for Electrostatics" },
        { label: "+ Create Paper", prompt: "Create a 5-question JEE Main test paper on Electrostatics & Capacitors" },
        { label: "Set Biweekly", prompt: "Update my 15-day biweekly test to JEE Main 30 Qs 60 min on Electrostatics and Mole Concept" },
        { label: "Start Focus", prompt: "Start focus timer" },
        { label: "Open Tests", prompt: "Open Test Series" },
      ];

  const executeAction = (action: HTAction): string => {
    const p = action.payload ?? {};
    switch (action.type) {
      case "navigate":
        if (action.target) {
          onNavigate(action.target as RouteId);
          return action.label || `Opened ${action.target}`;
        }
        return "";
      case "open_customize":
        onOpenCustomize();
        return action.label || "Opened Customize";
      case "start_focus":
        onSetFocusRunning(true);
        onNavigate("focus-mode");
        return action.label || "Focus Started";
      case "pause_focus":
        onSetFocusRunning(false);
        return action.label || "Focus Paused";
      case "add_task":
        if (action.value) {
          const sub =
            action.subject && VALID_SUBJECTS.has(action.subject)
              ? (action.subject as DailyTask["subject"])
              : "General";
          onAddTask(action.value, sub);
          return action.label || `Task Added: ${action.value.slice(0, 28)}`;
        }
        return "";
      case "delete_task":
        if (action.value) {
          const needle = action.value.trim().toLowerCase();
          const match = state.tasks.find(
            (t) => t.id === action.value || t.text.toLowerCase().includes(needle)
          );
          if (match) {
            onDeleteTask(match.id);
            return action.label || `Deleted Task`;
          }
        }
        return "";
      case "set_language":
        if (action.value === "hi" || action.value === "en") {
          onChangeLanguage(action.value);
          return action.value === "hi" ? "Language: Hinglish" : "Language: English";
        }
        return "";
      case "set_accent":
        if (
          action.value &&
          ["lime", "blue", "amber", "purple", "emerald"].includes(action.value)
        ) {
          onChangeAccent(action.value as AccentTheme);
          return `Theme: ${action.value}`;
        }
        return "";
      case "set_target_year":
        if (action.value && ["2027", "2028", "2029", "2030"].includes(action.value)) {
          onChangeTargetYear(Number(action.value) as TargetExamYear);
          return `Target: ${action.value}`;
        }
        return "";
      case "update_preferences": {
        const patch: Partial<UserPreferences> = {};
        if (typeof p.studentName === "string" && p.studentName.trim()) {
          patch.studentName = p.studentName.trim().slice(0, 60);
        }
        if (
          typeof p.studentClass === "string" &&
          ["9th", "10th", "11th", "12th", "Dropper"].includes(p.studentClass)
        ) {
          patch.studentClass = p.studentClass as UserPreferences["studentClass"];
        }
        if (typeof p.examGoal === "string" && VALID_GOALS.has(p.examGoal)) {
          patch.examGoal = p.examGoal as ExamGoal;
        }
        if (typeof p.dailyGoalHours === "number" && p.dailyGoalHours >= 1 && p.dailyGoalHours <= 18) {
          patch.dailyGoalHours = p.dailyGoalHours;
        }
        if (typeof p.pomodoroFocusMin === "number" && p.pomodoroFocusMin >= 5) {
          patch.pomodoroFocusMin = Math.round(p.pomodoroFocusMin);
        }
        if (typeof p.pomodoroBreakMin === "number" && p.pomodoroBreakMin >= 1) {
          patch.pomodoroBreakMin = Math.round(p.pomodoroBreakMin);
        }
        if (typeof p.grindFocusMin === "number" && p.grindFocusMin >= 10) {
          patch.grindFocusMin = Math.round(p.grindFocusMin);
        }
        if (typeof p.grindBreakMin === "number" && p.grindBreakMin >= 2) {
          patch.grindBreakMin = Math.round(p.grindBreakMin);
        }
        if (typeof p.liteMode === "boolean") patch.liteMode = p.liteMode;
        if (typeof p.viewStyle === "string" && ["modern", "classic", "aurora"].includes(p.viewStyle)) {
          patch.viewStyle = p.viewStyle as ViewStyle;
        }
        if (typeof p.fontScale === "string" && ["sm", "md", "lg"].includes(p.fontScale)) {
          patch.fontScale = p.fontScale as "sm" | "md" | "lg";
        }
        if (Object.keys(patch).length > 0) {
          onUpdatePreferences(patch);
          return action.label || "Settings Updated";
        }
        return "";
      }
      case "add_flashcard": {
        const front = typeof p.front === "string" ? p.front.trim() : "";
        const back = typeof p.back === "string" ? p.back.trim() : "";
        if (!front || !back) return "";
        const ch = findChapterByQuery(
          typeof p.chapter === "string" ? p.chapter : typeof p.chapterId === "string" ? p.chapterId : action.target
        ) || ALL_CHAPTERS[0];
        const exam: ExamType = p.exam === "advanced" ? "advanced" : "main";
        const kind: FlashcardKind =
          typeof p.kind === "string" && VALID_KINDS.has(p.kind)
            ? (p.kind as FlashcardKind)
            : "Concept";
        onAddFlashcard({
          chapterId: ch.id,
          kind,
          category: typeof p.formula === "string" && p.formula.trim() ? "formula" : "concept",
          front,
          back,
          formula: typeof p.formula === "string" && p.formula.trim() ? p.formula.trim() : undefined,
          explanation: typeof p.explanation === "string" && p.explanation.trim() ? p.explanation.trim() : undefined,
          trap: typeof p.trap === "string" && p.trap.trim() ? p.trap.trim() : undefined,
          exam,
        });
        return action.label || `Card Added (${exam === "advanced" ? "Adv" : "Main"} · ${ch.name})`;
      }
      case "delete_flashcard":
        if (action.value) {
          onDeleteFlashcard(action.value);
          return action.label || "Card Removed";
        }
        return "";
      case "save_theory": {
        const title = typeof p.title === "string" ? p.title.trim() : "";
        const content = typeof p.content === "string" ? p.content.trim() : "";
        if (!title || !content) return "";
        const ch = findChapterByQuery(
          typeof p.chapter === "string" ? p.chapter : typeof p.chapterId === "string" ? p.chapterId : action.target
        );
        const sub: Subject =
          typeof p.subject === "string" && VALID_SUBJECTS.has(p.subject)
            ? (p.subject as Subject)
            : ch?.subject || "Physics";
        const exam: ExamType | undefined =
          p.exam === "advanced" || p.exam === "main" ? p.exam : undefined;
        onSaveTheory({
          chapterId: ch?.id,
          title,
          subject: sub,
          content,
          formula: typeof p.formula === "string" && p.formula.trim() ? p.formula.trim() : undefined,
          exam,
          createdByAI: true,
        });
        return action.label || `Theory Saved: ${title.slice(0, 24)}`;
      }
      case "upsert_paper": {
        const title = typeof p.title === "string" ? p.title.trim() : "";
        if (!title) return "";
        const exam: ExamType = p.exam === "advanced" ? "advanced" : "main";
        const markC = Number(p.markingCorrect) || 4;
        const markW = p.markingWrong !== undefined ? Number(p.markingWrong) : -1;
        const durationMinutes = Math.max(5, Math.min(240, Number(p.durationMinutes) || 60));
        const rawNames = Array.isArray(p.chapterNames) ? p.chapterNames : [];
        const matchedChapterIds = rawNames
          .map((n) => findChapterByQuery(String(n))?.id)
          .filter((id): id is string => Boolean(id));
        const paperId = `ai-paper-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}`;

        let customQuestions: QuestionItem[] | undefined;
        if (Array.isArray(p.questions) && p.questions.length > 0) {
          customQuestions = p.questions
            .filter((q) => q && typeof q === "object" && typeof (q as Record<string, unknown>).text === "string")
            .map((raw, idx) => {
              const q = raw as Record<string, unknown>;
              const sub: Subject =
                typeof q.subject === "string" && VALID_SUBJECTS.has(q.subject)
                  ? (q.subject as Subject)
                  : "Physics";
              const opts = Array.isArray(q.options)
                ? q.options.map((o) => String(o)).slice(0, 4)
                : undefined;
              const qType =
                q.type === "numerical"
                  ? "numerical"
                  : q.type === "multi"
                  ? "multi"
                  : "mcq";
              return {
                id: `${paperId}-q${idx + 1}`,
                paperId,
                index: idx + 1,
                subject: sub,
                chapterId: matchedChapterIds[0] || "phy-electro",
                chapterName:
                  typeof q.chapterName === "string" && q.chapterName
                    ? q.chapterName
                    : String(rawNames[idx % Math.max(1, rawNames.length)] || title),
                topicName: title,
                exam,
                difficulty: q.difficulty === "Easy" || q.difficulty === "Hard" ? q.difficulty : "Medium",
                type: qType,
                text: String(q.text),
                options: qType === "numerical" ? undefined : opts && opts.length >= 2 ? opts : ["A", "B", "C", "D"],
                correctAnswer: String(q.correctAnswer ?? "0"),
                solution: String(q.solution ?? "Verify formula and units."),
                formula: String(q.formula ?? ""),
                examTrap: String(q.examTrap ?? "Check sign conventions and units."),
                yearTag: exam === "advanced" ? "AI JEE Adv" : "AI JEE Main",
                marksCorrect: markC,
                marksWrong: markW,
              };
            });
        }

        const totalQuestions = customQuestions?.length || Math.max(5, Math.min(180, Number(p.totalQuestions) || 25));
        onUpsertPaper({
          id: paperId,
          title,
          subtitle: customQuestions?.length
            ? `${customQuestions.length} AI Qs · ${durationMinutes} min · +${markC}/${markW}`
            : `${totalQuestions} Qs · ${durationMinutes} min · +${markC}/${markW}`,
          exam,
          category: "custom",
          totalQuestions,
          durationMinutes,
          totalMarks: totalQuestions * markC,
          chapterIds: matchedChapterIds.length > 0 ? matchedChapterIds : undefined,
          subject:
            typeof p.subject === "string" && VALID_SUBJECTS.has(p.subject)
              ? (p.subject as Subject)
              : undefined,
          markingCorrect: markC,
          markingWrong: markW,
          customQuestions,
          createdByAI: true,
        });
        return action.label || `Paper Saved: ${title.slice(0, 22)}`;
      }
      case "delete_paper":
        if (action.value) {
          onDeletePaper(action.value);
          return action.label || "Paper Deleted";
        }
        return "";
      case "update_biweekly_test": {
        const patch: Partial<BiweeklyTestConfig> = {};
        if (typeof p.title === "string" && p.title.trim()) patch.title = p.title.trim();
        if (p.exam === "main" || p.exam === "advanced") patch.exam = p.exam;
        if (typeof p.scheduledDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.scheduledDate)) {
          patch.scheduledDate = p.scheduledDate;
        }
        if (typeof p.totalQuestions === "number") {
          patch.totalQuestions = Math.max(5, Math.min(180, Math.round(p.totalQuestions)));
        }
        if (typeof p.durationMinutes === "number") {
          patch.durationMinutes = Math.max(10, Math.min(240, Math.round(p.durationMinutes)));
        }
        if (typeof p.markingCorrect === "number") patch.markingCorrect = p.markingCorrect;
        if (typeof p.markingWrong === "number") patch.markingWrong = p.markingWrong;
        if (Array.isArray(p.chapterNames) && p.chapterNames.length > 0) {
          const ids = p.chapterNames
            .map((n) => findChapterByQuery(String(n))?.id)
            .filter((id): id is string => Boolean(id));
          if (ids.length > 0) patch.chapterIds = ids;
        }
        if (Object.keys(patch).length > 0) {
          onUpdateBiweeklyTest(patch);
          return action.label || "Biweekly Test Updated";
        }
        return "";
      }
      case "set_chapter_status": {
        const ch = findChapterByQuery(action.target);
        if (ch && action.value && VALID_STATUSES.has(action.value)) {
          onSetChapterStatus(ch.id, action.value as ChapterStatus);
          return action.label || `${ch.name}: ${action.value}`;
        }
        return "";
      }
      case "add_mistake": {
        const qText = typeof p.questionText === "string" ? p.questionText.trim() : "";
        if (!qText) return "";
        const sub: Subject =
          typeof p.subject === "string" && VALID_SUBJECTS.has(p.subject)
            ? (p.subject as Subject)
            : "Physics";
        const reason: MistakeEntry["reasonTag"] =
          typeof p.reasonTag === "string" && VALID_REASONS.has(p.reasonTag)
            ? (p.reasonTag as MistakeEntry["reasonTag"])
            : "Conceptual";
        onAddMistake({
          questionId: `ai-m-${Date.now()}`,
          subject: sub,
          chapterName: typeof p.chapter === "string" && p.chapter ? p.chapter : "General",
          questionText: qText,
          yourAnswer: "—",
          correctAnswer: "Review",
          reasonTag: reason,
          note: "Logged by HT AI",
          solution: typeof p.solution === "string" ? p.solution : "Review concept & formula.",
        });
        return action.label || "Mistake Logged";
      }
      case "add_custom_subject":
        if (action.value && action.value.trim()) {
          onAddCustomSubject(action.value.trim(), "#38bdf8");
          return action.label || `Subject: ${action.value.trim()}`;
        }
        return "";
      default:
        return "";
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx > 0) {
        setImagePreview(dataUrl);
        setImageBase64(dataUrl.slice(commaIdx + 1));
        setImageMimeType(file.type || "image/jpeg");
      }
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageBase64("");
    setImagePreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleVoiceInput = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ht-no-mic-${Date.now()}`,
          role: "assistant",
          text: isHi
            ? "इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया टाइप करके पूछें।"
            : "Voice input is not supported in this browser. Please type your message to HT.",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const rec = new SR();
    rec.lang = isHi ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const toggleSpeak = (msg: HTMessage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.text);
    utter.lang = isHi ? "hi-IN" : "en-IN";
    utter.rate = 1.02;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if ((!trimmed && !imageBase64) || loading) return;

    const nowTime = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMsg: HTMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed || (isHi ? "इस फ़ोटो को समझाओ" : "Explain this image"),
      imagePreview: imagePreview || undefined,
      time: nowTime,
    };

    const currentHistory = messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const sendingImg = imageBase64;
    const sendingMime = imageMimeType;

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    clearImage();
    setLoading(true);

    try {
      const res = await fetch("/api/ht", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: currentHistory,
          language: preferences.language,
          imageBase64: sendingImg || undefined,
          imageMimeType: sendingMime,
          context: {
            studentName: preferences.studentName,
            studentClass: preferences.studentClass,
            targetExamYear: preferences.targetExamYear,
            examGoal: preferences.examGoal,
            activeRoute,
            focusSecondsToday: state.focusSecondsToday,
            focusRunning,
            biweeklyTitle: state.biweeklyTest?.title ?? "15-Day Biweekly Test",
            customPaperTitles: Array.isArray(state.customPapers)
              ? state.customPapers.map((cp) => cp.title)
              : [],
          },
        }),
      });

      const raw = await res.text();
      let data: {
        reply?: string;
        action?: HTAction;
        actions?: HTAction[];
        error?: unknown;
      } = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        data = {};
      }

      if (!res.ok) {
        if (isMissingBackendResponse(res.status, data.error)) {
          const localRes = runLocalHTFallback(trimmed, state, Boolean(sendingImg));
          const appliedLabels: string[] = [];
          for (const act of localRes.actions) {
            const resultLabel = executeAction(act);
            if (resultLabel) appliedLabels.push(resultLabel);
          }
          setMessages((prev) => [
            ...prev,
            {
              id: `ht-local-${Date.now()}`,
              role: "assistant",
              text: localRes.reply,
              actions: localRes.actions.length > 0 ? localRes.actions : undefined,
              actionLabels: appliedLabels.length > 0 ? appliedLabels : undefined,
              actionApplied: appliedLabels.length > 0,
              time: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            },
          ]);
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            text: extractApiError(
              data.error,
              isHi
                ? "HT अभी जवाब नहीं दे पा रहा। कृपया थोड़ी देर बाद फिर पूछें।"
                : "HT couldn't reach the server right now. Please try again."
            ),
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
        ]);
        return;
      }

      const incomingActions: HTAction[] = Array.isArray(data.actions) && data.actions.length > 0
        ? data.actions
        : data.action
        ? [data.action]
        : [];
      const appliedLabels: string[] = [];
      for (const act of incomingActions) {
        const resultLabel = executeAction(act);
        if (resultLabel) appliedLabels.push(resultLabel);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ht-${Date.now()}`,
          role: "assistant",
          text:
            data.reply ||
            (isHi ? "हो गया! बताइए अगला काम क्या है?" : "Done! What's next?"),
          actions: incomingActions.length > 0 ? incomingActions : undefined,
          actionLabels: appliedLabels.length > 0 ? appliedLabels : undefined,
          actionApplied: appliedLabels.length > 0,
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `net-${Date.now()}`,
          role: "assistant",
          text: isHi
            ? "नेटवर्क दिक्कत आई। कृपया दोबारा कोशिश करें।"
            : "Network hiccup! Please try asking HT again.",
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([
      {
        id: `ht-reset-${Date.now()}`,
        role: "assistant",
        text: isHi
          ? "चैट साफ़ हो गई! बताओ, अब HT क्या करे?"
          : "Fresh start! Ask HT anything or give me a command.",
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      },
    ]);
  };

  const robotMood = listening
    ? "listening"
    : loading
    ? "thinking"
    : speakingId
    ? "speaking"
    : "idle";

  return (
    <>
      {open && (
        <div
          className={`fixed z-50 flex flex-col overflow-hidden rounded-3xl border border-[rgba(var(--accent-primary-rgb),0.45)] bg-[#090f1b]/98 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-xl transition-all duration-200 ${
            expanded
              ? "inset-3 sm:inset-6"
              : "bottom-22 right-4 w-[380px] max-w-[calc(100vw-1.5rem)] h-[560px] max-h-[calc(100vh-7rem)]"
          }`}
          role="dialog"
          aria-label="HT AI Mode Assistant"
        >
          {/* HT Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 bg-gradient-to-r from-[#0d1628] via-[#0b1322] to-[#0e1a2e] px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[rgba(var(--accent-primary-rgb),0.55)] bg-slate-950/90 shadow-inner">
                <HTRobotIcon mood={robotMood} className="h-9 w-9" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-base font-bold tracking-tight text-white">
                    HT
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[rgba(var(--accent-primary-rgb),0.15)] px-1.5 py-0.5 text-[10px] font-bold text-accent">
                    <Sparkles className="h-2.5 w-2.5" />
                    AI MODE
                  </span>
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {listening
                    ? isHi
                      ? "सुन रहा हूँ..."
                      : "Listening..."
                    : loading
                    ? isHi
                      ? "सोच रहा हूँ..."
                      : "Thinking..."
                    : isHi
                    ? "कुछ भी पूछो, बोलो या ऐप कंट्रोल करो"
                    : "Ask anything, talk by voice, control app"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={resetChat}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                title={isHi ? "नई चैट" : "Clear chat"}
                aria-label="Clear HT chat"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                title={expanded ? "Compact view" : "Expand HT"}
                aria-label={expanded ? "Collapse HT window" : "Expand HT window"}
              >
                {expanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close HT AI Mode"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950">
                    <HTRobotIcon mood="idle" className="h-6 w-6" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] space-y-2 rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    m.role === "user"
                      ? "bg-[rgba(var(--accent-primary-rgb),0.16)] border border-[rgba(var(--accent-primary-rgb),0.35)] text-slate-50 rounded-tr-sm"
                      : "bg-slate-900/90 border border-slate-800 text-slate-200 rounded-tl-sm"
                  }`}
                >
                  {m.imagePreview && (
                    <img
                      src={m.imagePreview}
                      alt="Attached question"
                      className="max-h-44 rounded-xl border border-slate-700 object-contain"
                    />
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.text}</div>

                  {m.actionLabels && m.actionLabels.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {m.actionLabels.map((lbl, idx) => (
                        <span
                          key={`${m.id}-act-${idx}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[rgba(var(--accent-primary-rgb),0.45)] bg-[rgba(var(--accent-primary-rgb),0.12)] px-2 py-0.5 text-[10px] font-bold text-accent"
                        >
                          <Zap className="h-2.5 w-2.5" />
                          {lbl}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-0.5 text-[10px] text-slate-500">
                    <span>{m.time}</span>
                    {m.role === "assistant" && (
                      <button
                        type="button"
                        onClick={() => toggleSpeak(m)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-accent transition-colors"
                        title={isHi ? "बोलकर सुनाओ" : "Read aloud"}
                      >
                        {speakingId === m.id ? (
                          <VolumeX className="h-3.5 w-3.5 text-sky-400" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-slate-950">
                  <HTRobotIcon mood="thinking" className="h-6 w-6" />
                </div>
                <div className="rounded-2xl border border-slate-800 bg-slate-900/80 px-3.5 py-2.5 text-xs text-slate-300 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-amber-400 animate-bounce" />
                  <span
                    className="h-2 w-2 rounded-full bg-sky-400 animate-bounce"
                    style={{ animationDelay: "120ms" }}
                  />
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--accent-primary)] animate-bounce"
                    style={{ animationDelay: "240ms" }}
                  />
                  <span className="ml-1 text-slate-400">
                    {isHi ? "HT सोच रहा है..." : "HT is thinking..."}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Chips */}
          <div className="flex gap-1.5 overflow-x-auto px-3.5 pb-2 pt-1 no-scrollbar border-t border-slate-800/60 bg-[#080d17]">
            {quickChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => sendMessage(chip.prompt)}
                className="shrink-0 rounded-xl border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-[var(--accent-primary)] hover:text-accent transition-colors whitespace-nowrap"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Image Attachment Preview */}
          {imagePreview && (
            <div className="flex items-center gap-2.5 border-t border-slate-800/70 bg-[#090f1b] px-3.5 py-2">
              <img
                src={imagePreview}
                alt="Upload preview"
                className="h-11 w-11 rounded-lg border border-slate-700 object-cover"
              />
              <span className="flex-1 truncate text-xs text-slate-300">
                {isHi ? "फ़ोटो जुड़ी है — सवाल लिखकर भेजें" : "Image attached — ask HT about it"}
              </span>
              <button
                type="button"
                onClick={clearImage}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-800/90 bg-[#070b14] p-2.5"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-300 hover:border-[var(--accent-primary)] hover:text-accent transition-colors"
              title={isHi ? "सवाल की फ़ोटो लगाएँ" : "Attach question image"}
              aria-label="Attach image for HT"
            >
              <ImagePlus className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                listening
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-300 animate-pulse"
                  : "border-slate-700/80 bg-slate-900 text-slate-300 hover:border-[var(--accent-primary)] hover:text-accent"
              }`}
              title={isHi ? "बोलकर पूछें" : "Speak to HT"}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
            >
              {listening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isHi ? "HT से कुछ भी पूछो या बोलो..." : "Ask or tell HT anything..."
              }
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-[var(--accent-primary)] focus:outline-none"
            />

            <button
              type="submit"
              disabled={loading || (!input.trim() && !imageBase64)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl btn-accent disabled:opacity-40"
              aria-label="Send message to HT"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Draggable HT AI Assistant Sticker Mascot */}
      <button
        type="button"
        onPointerDown={handleFabPointerDown}
        onPointerMove={handleFabPointerMove}
        onPointerUp={handleFabPointerUp}
        onPointerCancel={handleFabPointerUp}
        onClick={() => {
          if (suppressClickRef.current) return;
          onOpenChange(!open);
        }}
        style={{ left: `${fabPos.x}px`, top: `${fabPos.y}px` }}
        className={`group fixed z-50 flex h-16 w-16 touch-none select-none items-center justify-center rounded-full border-2 border-[rgba(var(--accent-primary-rgb),0.75)] bg-gradient-to-b from-[#13221c] via-[#0b1514] to-[#08100f] shadow-[0_0_26px_rgba(var(--accent-primary-rgb),0.32),0_12px_30px_rgba(0,0,0,0.65)] ${
          isDraggingFab
            ? "cursor-grabbing scale-110 ring-4 ring-[rgba(var(--accent-primary-rgb),0.35)]"
            : "cursor-grab hover:scale-105 active:scale-95 transition-transform"
        }`}
        aria-label="Open or drag HT AI Mode Assistant"
        title={
          open
            ? isHi ? "HT AI बंद करें (खींचकर कहीं भी रखें)" : "Close HT AI (drag to move)"
            : isHi ? "HT AI (टैप करें या खींचकर कहीं भी रखें)" : "HT AI (tap to open, hold & drag to move)"
        }
      >
        {/* Subtle pulsing glow halo */}
        <span className="pointer-events-none absolute -inset-1 rounded-full border border-[rgba(var(--accent-primary-rgb),0.28)] group-hover:border-[rgba(var(--accent-primary-rgb),0.6)] transition-colors" />

        {/* Cute Sticker-Style Full Mascot SVG */}
        <svg
          viewBox="0 0 72 72"
          className="h-14 w-14 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Die-cut white sticker backing silhouette */}
          <g stroke="#f8fafc" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" fill="#f8fafc">
            <path d="M18 19 L36 11 L54 19 L36 27 Z" />
            <rect x="20" y="21" width="32" height="23" rx="11" />
            <rect x="24" y="43" width="24" height="16" rx="7" />
            <path d="M24 47 L15 41" />
            <path d="M48 48 L56 53" />
            <rect x="26" y="57" width="8" height="8" rx="4" />
            <rect x="38" y="57" width="8" height="8" rx="4" />
          </g>

          {/* Left waving arm */}
          <path d="M24 47 L15 41" stroke="#34d399" strokeWidth="5" strokeLinecap="round" />
          <circle cx="14" cy="40" r="3.4" fill="#c8f52e" />
          {/* Right arm */}
          <path d="M48 48 L56 53" stroke="#34d399" strokeWidth="5" strokeLinecap="round" />
          <circle cx="57" cy="54" r="3.2" fill="#c8f52e" />

          {/* Legs / boots */}
          <rect x="26" y="56" width="8" height="9" rx="4" fill="#1e293b" />
          <rect x="38" y="56" width="8" height="9" rx="4" fill="#1e293b" />
          <rect x="26" y="61" width="8" height="4" rx="2" fill="#c8f52e" />
          <rect x="38" y="61" width="8" height="4" rx="2" fill="#c8f52e" />

          {/* Body */}
          <rect x="24" y="43" width="24" height="15" rx="7" fill="#10b981" />
          <rect x="29" y="47" width="14" height="7" rx="3.5" fill="#064e3b" />
          <circle cx="33" cy="50.5" r="1.5" fill="#c8f52e" />
          <circle cx="39" cy="50.5" r="1.5" fill="#38bdf8" />

          {/* Head */}
          <rect x="20" y="21" width="32" height="23" rx="11" fill="#10b981" />
          {/* Ear pods */}
          <rect x="16" y="28" width="4.5" height="9" rx="2.2" fill="#065f46" />
          <rect x="51.5" y="28" width="4.5" height="9" rx="2.2" fill="#065f46" />
          {/* Visor screen */}
          <rect x="24" y="26" width="24" height="13" rx="6" fill="#020617" />

          {/* Cute expressive eyes */}
          <rect x="28.5" y="29.5" width="4.8" height="6" rx="2.4" fill={open ? "#38bdf8" : "#c8f52e"} />
          <rect x="38.7" y="29.5" width="4.8" height="6" rx="2.4" fill={open ? "#38bdf8" : "#c8f52e"} />
          <circle cx="30" cy="31" r="1.2" fill="#ffffff" />
          <circle cx="40.2" cy="31" r="1.2" fill="#ffffff" />
          {/* Smile */}
          <path d="M33.2 36.2 Q36 38.4 38.8 36.2" stroke={open ? "#38bdf8" : "#c8f52e"} strokeWidth="1.6" strokeLinecap="round" />

          {/* Academic Study Cap */}
          <path d="M18 19 L36 11 L54 19 L36 27 Z" fill="#0f172a" />
          <path d="M24 21.5 L36 26.5 L48 21.5 L46 25 C41 27.5 31 27.5 26 25 Z" fill="#1e293b" />
          <path d="M51 20.5 L53 29" stroke="#fbbf24" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="53" cy="29.5" r="2" fill="#fbbf24" />
        </svg>

        {/* Crisp AI badge */}
        <span className="absolute -bottom-1 -right-0.5 flex items-center gap-0.5 rounded-full border border-[#08100f] bg-[var(--accent-primary)] px-1.5 py-0.5 text-[9px] font-extrabold tracking-tight text-[var(--accent-primary-ink)] shadow">
          <Sparkles className="h-2.5 w-2.5" />
          {open ? (isHi ? "बंद" : "×") : "AI"}
        </span>
      </button>
    </>
  );
};
