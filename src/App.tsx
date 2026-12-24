import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AuthUserProfile,
  BiweeklyTestConfig,
  RouteId,
  TestPaperMeta,
  TimerMode,
  UserPreferences,
  ViewStyle,
} from "./types";
import { useAppStore } from "./store/useAppStore";
import { ambientAudio } from "./utils/ambientAudio";
import { AuthScreen } from "./components/AuthScreen";
import { Sidebar } from "./components/Sidebar";
import { Header } from "./components/Header";
import { CustomizationModal } from "./components/CustomizationModal";
import { WalkthroughModal } from "./components/WalkthroughModal";
import { HTAssistant } from "./components/HTAssistant";
import { HomeDashboard } from "./components/HomeDashboard";
import { FocusModeView } from "./components/FocusModeView";
import { TestSeriesHub } from "./components/TestSeriesHub";
import { FlashCardsView } from "./components/FlashCardsView";
import { MindMapsView } from "./components/MindMapsView";
import { PriorityMapView } from "./components/PriorityMapView";
import { DoubtSolverView } from "./components/DoubtSolverView";
import { NotesAndResourcesView } from "./components/NotesAndResourcesView";
import { PlanCommunityPlayView } from "./components/PlanCommunityPlayView";
import { PracticeLogView } from "./components/PracticeLogView";
import { StudyHoursView } from "./components/StudyHoursView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { clearSession, readSession, saveSession } from "./utils/localAuth";

const RESOURCE_ROUTES = new Set<RouteId>([
  "formula-sheets",
  "notes-library",
  "pyq-xray",
  "one-pager",
  "short-notes",
  "ncert-mapping",
  "class-12-boards",
  "pyq-analysis",
  "pyq-papers",
  "chapter-pyqs",
  "rank-booster",
  "elimination-lab",
  "unique-pyqs",
  "question-bank",
  "one-shots",
  "manzil-planner",
  "one-shot-planner",
  "cutoffs-ranks",
  "distraction-free",
  "free-material",
  "readiness-check",
  "ncert-solutions",
]);

const VIEW_STYLE_CYCLE: ViewStyle[] = ["modern", "classic", "aurora"];
const ACTIVE_FOCUS_KEY = "padho_active_focus_session_v1";

interface ActiveFocusSession {
  running: boolean;
  subject: string;
  timerMode: TimerMode;
  isBreak: boolean;
  lastTickAt: number;
  remainingCountdownSec: number;
}

function readSavedFocusSession(): ActiveFocusSession | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_FOCUS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveFocusSession>;
    if (
      parsed &&
      parsed.running === true &&
      typeof parsed.lastTickAt === "number" &&
      typeof parsed.subject === "string" &&
      (parsed.timerMode === "stopwatch" ||
        parsed.timerMode === "pomodoro" ||
        parsed.timerMode === "grind")
    ) {
      return {
        running: true,
        subject: parsed.subject,
        timerMode: parsed.timerMode,
        isBreak: Boolean(parsed.isBreak),
        lastTickAt: parsed.lastTickAt,
        remainingCountdownSec:
          typeof parsed.remainingCountdownSec === "number"
            ? parsed.remainingCountdownSec
            : 0,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return null;
}

function saveFocusSession(session: ActiveFocusSession | null) {
  try {
    if (!session || !session.running) {
      window.localStorage.removeItem(ACTIVE_FOCUS_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_FOCUS_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const {
    state,
    updatePreferences,
    addFocusTick,
    addCustomSubject,
    removeCustomSubject,
    addTask,
    toggleTask,
    deleteTask,
    setChapterStatus,
    toggleTopic,
    rateFlashcard,
    addCustomFlashcard,
    deleteCustomFlashcard,
    upsertCustomTheory,
    deleteCustomTheory,
    upsertCustomPaper,
    deleteCustomPaper,
    updateBiweeklyTest,
    toggleMindMapRevised,
    saveMindMapNote,
    saveCustomNote,
    toggleBookmark,
    recordTestAttempt,
    addMistake,
    deleteMistake,
    addPracticeLog,
    deletePracticeLog,
    addStudyHoursLog,
    deleteStudyHoursLog,
    addCredits,
    addCommunityPost,
    toggleLikePost,
    sendChatMessage,
    addXp,
    resetAllStatsToZero,
    importStateJson,
  } = useAppStore();

  const [activeRoute, setActiveRoute] = useState<RouteId>("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [htOpen, setHtOpen] = useState(false);
  const [pendingPaper, setPendingPaper] = useState<TestPaperMeta | null>(null);

  // Persistent session restored across app switches & reloads (cleared on Logout)
  const [authToken, setAuthToken] = useState<string | null>(() => {
    return readSession()?.token ?? null;
  });

  // Validate server-issued session token in the background on boot (keeps local sessions active)
  useEffect(() => {
    const saved = readSession();
    if (!saved) return;
    if (saved.token.startsWith("local-session-")) {
      return;
    }
    fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${saved.token}` },
    })
      .then((res) => {
        if (res.status === 401) {
          clearSession();
          setAuthToken(null);
        }
      })
      .catch(() => {
        // Keep session active if temporarily offline
      });
  }, []);

  // Global persistent Focus Timer state (restored if user returns after app close)
  const [focusRunning, setFocusRunning] = useState<boolean>(() => {
    return readSavedFocusSession()?.running ?? false;
  });
  const [focusSubject, setFocusSubject] = useState<string>(() => {
    return readSavedFocusSession()?.subject ?? "Physics";
  });
  const [timerMode, setTimerMode] = useState<TimerMode>(() => {
    return readSavedFocusSession()?.timerMode ?? "stopwatch";
  });
  const [isBreak, setIsBreak] = useState<boolean>(() => {
    return readSavedFocusSession()?.isBreak ?? false;
  });
  const [remainingCountdownSec, setRemainingCountdownSec] = useState<number>(
    () => {
      const saved = readSavedFocusSession();
      if (saved && saved.timerMode !== "stopwatch") {
        return saved.remainingCountdownSec;
      }
      return state.preferences.pomodoroFocusMin * 60;
    }
  );
  const lastTickAtRef = useRef<number>(
    readSavedFocusSession()?.lastTickAt ?? Date.now()
  );
  const remainingRef = useRef<number>(remainingCountdownSec);
  const isBreakRef = useRef<boolean>(isBreak);

  useEffect(() => {
    remainingRef.current = remainingCountdownSec;
  }, [remainingCountdownSec]);

  useEffect(() => {
    isBreakRef.current = isBreak;
  }, [isBreak]);

  const handleNavigate = useCallback((route: RouteId) => {
    if (route === "customization") {
      setCustomizeOpen(true);
      return;
    }
    setActiveRoute(route);
    try {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      window.scrollTo(0, 0);
    }
  }, []);

  const handleChangeTimerMode = useCallback(
    (mode: TimerMode) => {
      const nextRemaining =
        mode === "pomodoro"
          ? state.preferences.pomodoroFocusMin * 60
          : mode === "grind"
          ? state.preferences.grindFocusMin * 60
          : 0;
      isBreakRef.current = false;
      remainingRef.current = nextRemaining;
      lastTickAtRef.current = Date.now();
      setTimerMode(mode);
      setIsBreak(false);
      setRemainingCountdownSec(nextRemaining);
    },
    [state.preferences.pomodoroFocusMin, state.preferences.grindFocusMin]
  );

  // Sync timer countdown durations when user customizes Pomodoro / Grind lengths while paused
  useEffect(() => {
    if (focusRunning) return;
    if (timerMode === "pomodoro") {
      setRemainingCountdownSec(
        (isBreak
          ? state.preferences.pomodoroBreakMin
          : state.preferences.pomodoroFocusMin) * 60
      );
    } else if (timerMode === "grind") {
      setRemainingCountdownSec(
        (isBreak
          ? state.preferences.grindBreakMin
          : state.preferences.grindFocusMin) * 60
      );
    }
  }, [
    focusRunning,
    timerMode,
    isBreak,
    state.preferences.pomodoroFocusMin,
    state.preferences.pomodoroBreakMin,
    state.preferences.grindFocusMin,
    state.preferences.grindBreakMin,
  ]);

  // Wall-clock persistent timer ticking (keeps exact time even when app is in background or screen locked)
  const syncFocusClock = useCallback(() => {
    if (!focusRunning) return;
    const now = Date.now();
    const elapsedSec = Math.floor((now - lastTickAtRef.current) / 1000);
    if (elapsedSec <= 0) return;

    // Preserve sub-second remainder so there is zero drift
    lastTickAtRef.current += elapsedSec * 1000;

    if (timerMode === "stopwatch") {
      addFocusTick(focusSubject, elapsedSec);
      saveFocusSession({
        running: true,
        subject: focusSubject,
        timerMode,
        isBreak: false,
        lastTickAt: lastTickAtRef.current,
        remainingCountdownSec: 0,
      });
      return;
    }

    const focusDurSec =
      (timerMode === "pomodoro"
        ? state.preferences.pomodoroFocusMin
        : state.preferences.grindFocusMin) * 60;
    const breakDurSec =
      (timerMode === "pomodoro"
        ? state.preferences.pomodoroBreakMin
        : state.preferences.grindBreakMin) * 60;

    let rem = remainingRef.current;
    let curBreak = isBreakRef.current;
    let toAdvance = elapsedSec;
    let focusEarned = 0;

    while (toAdvance > 0) {
      if (rem <= 0) {
        curBreak = !curBreak;
        rem = curBreak ? breakDurSec : focusDurSec;
      }
      if (toAdvance < rem) {
        if (!curBreak) focusEarned += toAdvance;
        rem -= toAdvance;
        toAdvance = 0;
      } else {
        if (!curBreak) focusEarned += rem;
        toAdvance -= rem;
        curBreak = !curBreak;
        rem = curBreak ? breakDurSec : focusDurSec;
      }
    }

    if (focusEarned > 0) {
      addFocusTick(focusSubject, focusEarned);
    }

    isBreakRef.current = curBreak;
    remainingRef.current = rem;
    setIsBreak(curBreak);
    setRemainingCountdownSec(rem);
    saveFocusSession({
      running: true,
      subject: focusSubject,
      timerMode,
      isBreak: curBreak,
      lastTickAt: lastTickAtRef.current,
      remainingCountdownSec: rem,
    });
  }, [
    focusRunning,
    timerMode,
    focusSubject,
    addFocusTick,
    state.preferences.pomodoroFocusMin,
    state.preferences.pomodoroBreakMin,
    state.preferences.grindFocusMin,
    state.preferences.grindBreakMin,
  ]);

  useEffect(() => {
    if (!focusRunning) {
      saveFocusSession(null);
      return;
    }

    // Restore timestamp only when resuming an active saved session; otherwise stamp now
    const saved = readSavedFocusSession();
    if (saved) {
      lastTickAtRef.current = saved.lastTickAt;
    } else {
      lastTickAtRef.current = Date.now();
    }
    syncFocusClock();

    // Persist active session right away when starting or switching subject/mode
    saveFocusSession({
      running: true,
      subject: focusSubject,
      timerMode,
      isBreak: isBreakRef.current,
      lastTickAt: lastTickAtRef.current,
      remainingCountdownSec: remainingRef.current,
    });

    const id = window.setInterval(syncFocusClock, 1000);
    const persistSnapshot = () => {
      syncFocusClock();
      saveFocusSession({
        running: true,
        subject: focusSubject,
        timerMode,
        isBreak: isBreakRef.current,
        lastTickAt: lastTickAtRef.current,
        remainingCountdownSec: remainingRef.current,
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncFocusClock();
      } else {
        persistSnapshot();
      }
    };
    const onFocus = () => syncFocusClock();

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    window.addEventListener("pagehide", persistSnapshot);

    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
      window.removeEventListener("pagehide", persistSnapshot);
    };
  }, [focusRunning, focusSubject, timerMode, syncFocusClock]);

  const handleToggleFocus = useCallback(() => {
    if (focusRunning) {
      syncFocusClock();
      saveFocusSession(null);
      setFocusRunning(false);
    } else {
      lastTickAtRef.current = Date.now();
      saveFocusSession({
        running: true,
        subject: focusSubject,
        timerMode,
        isBreak: isBreakRef.current,
        lastTickAt: lastTickAtRef.current,
        remainingCountdownSec: remainingRef.current,
      });
      setFocusRunning(true);
    }
  }, [focusRunning, focusSubject, timerMode, syncFocusClock]);

  // Ambient Audio sync
  useEffect(() => {
    const sound = state.preferences.ambientSound;
    if (sound === "off") {
      ambientAudio.stop();
    } else {
      ambientAudio.play(sound, state.preferences.ambientVolume);
    }
    return () => {
      if (sound === "off") ambientAudio.stop();
    };
  }, [state.preferences.ambientSound]);

  useEffect(() => {
    ambientAudio.setVolume(state.preferences.ambientVolume);
  }, [state.preferences.ambientVolume]);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  const handleToggleViewStyle = useCallback(() => {
    const idx = VIEW_STYLE_CYCLE.indexOf(state.preferences.viewStyle);
    const next = VIEW_STYLE_CYCLE[(idx + 1) % VIEW_STYLE_CYCLE.length];
    updatePreferences({ viewStyle: next });
  }, [state.preferences.viewStyle, updatePreferences]);

  const handleUpdatePrefsSynced = useCallback(
    (patch: Partial<UserPreferences>) => {
      updatePreferences(patch);
      if (
        authToken &&
        !authToken.startsWith("local-session-") &&
        (patch.studentName !== undefined ||
          patch.studentClass !== undefined ||
          patch.targetExamYear !== undefined ||
          patch.examGoal !== undefined ||
          patch.stream !== undefined)
      ) {
        fetch("/api/auth/profile", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            name: patch.studentName,
            studentClass: patch.studentClass,
            targetExamYear: patch.targetExamYear,
            examGoal: patch.examGoal,
            stream: patch.stream,
          }),
        }).catch(() => {
          // keep local state responsive if transient error
        });
      }
    },
    [authToken, updatePreferences]
  );

  const handleAuthenticated = useCallback(
    (token: string, user: AuthUserProfile, isNewSignup: boolean) => {
      if (isNewSignup) {
        resetAllStatsToZero();
      }
      const safeUser: AuthUserProfile = {
        id: user?.id || `usr-${Date.now()}`,
        name: user?.name || "Student",
        email: user?.email || "",
        studentClass: user?.studentClass || "11th",
        targetExamYear: user?.targetExamYear || 2028,
        examGoal: user?.examGoal || "JEE Main + Advanced",
        stream: user?.stream || "PCM",
        createdAt: user?.createdAt || new Date().toISOString(),
      };
      updatePreferences({
        studentName: safeUser.name,
        email: safeUser.email,
        studentClass: safeUser.studentClass,
        targetExamYear: safeUser.targetExamYear,
        examGoal: safeUser.examGoal,
        stream: safeUser.stream,
      });
      saveSession(token, safeUser);
      setActiveRoute("home");
      setAuthToken(token);
      try {
        window.scrollTo(0, 0);
      } catch {
        // ignore
      }
    },
    [resetAllStatsToZero, updatePreferences]
  );

  const handleLogout = useCallback(() => {
    setFocusRunning(false);
    setHtOpen(false);
    setCustomizeOpen(false);
    setSidebarOpen(false);
    clearSession();
    if (authToken && !authToken.startsWith("local-session-")) {
      fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {});
    }
    setAuthToken(null);
  }, [authToken]);

  const handleResetAll = useCallback(() => {
    setFocusRunning(false);
    setIsBreak(false);
    resetAllStatsToZero();
    if (timerMode === "pomodoro") {
      setRemainingCountdownSec(state.preferences.pomodoroFocusMin * 60);
    } else if (timerMode === "grind") {
      setRemainingCountdownSec(state.preferences.grindFocusMin * 60);
    }
  }, [
    resetAllStatsToZero,
    timerMode,
    state.preferences.pomodoroFocusMin,
    state.preferences.grindFocusMin,
  ]);

  const handleStartBiweeklyTest = useCallback(
    (override?: BiweeklyTestConfig) => {
      const cfg = override ?? state.biweeklyTest;
      const paper: TestPaperMeta = {
        id: `biweekly-${cfg.exam}-${Date.now()}`,
        title: cfg.title,
        subtitle: `15-Day Biweekly · ${cfg.totalQuestions} Qs · ${cfg.durationMinutes} min · +${cfg.markingCorrect}/${cfg.markingWrong}`,
        exam: cfg.exam,
        category: "custom",
        totalQuestions: cfg.totalQuestions,
        durationMinutes: cfg.durationMinutes,
        totalMarks: cfg.totalQuestions * cfg.markingCorrect,
        chapterIds: cfg.chapterIds.length > 0 ? cfg.chapterIds : undefined,
        markingCorrect: cfg.markingCorrect,
        markingWrong: cfg.markingWrong,
      };
      setPendingPaper(paper);
      setActiveRoute("test-series");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [state.biweeklyTest]
  );

  const renderView = () => {
    if (activeRoute === "home") {
      return (
        <HomeDashboard
          state={state}
          focusRunning={focusRunning}
          focusSubject={focusSubject}
          onSetFocusSubject={setFocusSubject}
          onToggleFocus={handleToggleFocus}
          onNavigate={handleNavigate}
          onAddTask={addTask}
          onToggleTask={toggleTask}
          onDeleteTask={deleteTask}
          onResetAll={handleResetAll}
          onUpdateBiweeklyTest={updateBiweeklyTest}
          onStartBiweeklyTest={handleStartBiweeklyTest}
        />
      );
    }

    if (activeRoute === "focus-mode") {
      return (
        <FocusModeView
          state={state}
          running={focusRunning}
          activeSubject={focusSubject}
          timerMode={timerMode}
          onChangeMode={handleChangeTimerMode}
          onSelectSubject={setFocusSubject}
          onToggleRun={handleToggleFocus}
          onUpdatePrefs={updatePreferences}
          onAddSubject={addCustomSubject}
          onRemoveSubject={removeCustomSubject}
          remainingCountdownSec={remainingCountdownSec}
          isBreak={isBreak}
        />
      );
    }

    if (activeRoute === "practice-log") {
      return (
        <PracticeLogView
          state={state}
          onAddLog={addPracticeLog}
          onDeleteLog={deletePracticeLog}
        />
      );
    }

    if (activeRoute === "study-hours") {
      return (
        <StudyHoursView
          state={state}
          onAddLog={addStudyHoursLog}
          onDeleteLog={deleteStudyHoursLog}
        />
      );
    }

    if (
      activeRoute === "test-series" ||
      activeRoute === "test-series-main" ||
      activeRoute === "test-series-advanced" ||
      activeRoute === "test-analysis" ||
      activeRoute === "leaderboard" ||
      activeRoute === "test-iq"
    ) {
      const initialMode =
        activeRoute === "test-series-main"
          ? "main"
          : activeRoute === "test-series-advanced"
          ? "advanced"
          : activeRoute === "test-analysis"
          ? "analysis"
          : activeRoute === "leaderboard"
          ? "leaderboard"
          : activeRoute === "test-iq"
          ? "iq"
          : "hub";
      return (
        <TestSeriesHub
          key={`${activeRoute}-${pendingPaper?.id ?? "none"}`}
          state={state}
          initialMode={initialMode}
          autoLaunchPaper={pendingPaper}
          onClearAutoLaunch={() => setPendingPaper(null)}
          onDeleteCustomPaper={deleteCustomPaper}
          onNavigate={handleNavigate}
          onRecordAttempt={recordTestAttempt}
        />
      );
    }

    if (activeRoute === "flash-cards") {
      return (
        <FlashCardsView
          state={state}
          onRateCard={rateFlashcard}
          onAddCustomCard={addCustomFlashcard}
          onToggleBookmark={toggleBookmark}
          onToggleLanguage={(language) => updatePreferences({ language })}
        />
      );
    }

    if (activeRoute === "mind-maps") {
      return (
        <MindMapsView
          state={state}
          onToggleRevised={toggleMindMapRevised}
          onSaveNote={saveMindMapNote}
        />
      );
    }

    if (activeRoute === "priority-map" || activeRoute === "topic-lists") {
      return (
        <PriorityMapView
          key={activeRoute}
          state={state}
          initialTab={activeRoute === "topic-lists" ? "topics" : "hub"}
          onSetChapterStatus={setChapterStatus}
          onToggleTopic={toggleTopic}
        />
      );
    }

    if (activeRoute === "doubt-solver" || activeRoute === "recharge") {
      return (
        <DoubtSolverView
          key={activeRoute}
          state={state}
          mode={activeRoute === "recharge" ? "recharge" : "solver"}
          onAddCredits={addCredits}
        />
      );
    }

    if (RESOURCE_ROUTES.has(activeRoute)) {
      return (
        <NotesAndResourcesView
          route={activeRoute}
          state={state}
          onNavigate={handleNavigate}
          onToggleBookmark={toggleBookmark}
          onSaveCustomNote={saveCustomNote}
          onDeleteCustomTheory={deleteCustomTheory}
        />
      );
    }

    return (
      <PlanCommunityPlayView
        route={activeRoute}
        state={state}
        onNavigate={handleNavigate}
        onAddTask={addTask}
        onToggleTask={toggleTask}
        onDeleteTask={deleteTask}
        onAddMistake={addMistake}
        onDeleteMistake={deleteMistake}
        onAddPost={addCommunityPost}
        onToggleLikePost={toggleLikePost}
        onSendChat={sendChatMessage}
        onAddXp={addXp}
        onResetAll={handleResetAll}
        onOpenCustomize={() => setCustomizeOpen(true)}
        onLogout={handleLogout}
      />
    );
  };

  if (!authToken) {
    return (
      <AuthScreen
        language={state.preferences.language}
        onLanguageChange={(language) => updatePreferences({ language })}
        onAuthenticated={handleAuthenticated}
        defaultEmail={state.preferences.email}
      />
    );
  }

  return (
    <ErrorBoundary
      fallbackLabel="padho Learn Pro — Recovery"
      onResetRoute={() => setActiveRoute("home")}
    >
      <div className="bg-study-grid flex min-h-screen text-slate-100">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activeRoute={activeRoute}
          onNavigate={handleNavigate}
          language={state.preferences.language}
          onLanguageChange={(language) => handleUpdatePrefsSynced({ language })}
          liteMode={state.preferences.liteMode}
          onToggleLiteMode={() =>
            handleUpdatePrefsSynced({ liteMode: !state.preferences.liteMode })
          }
          viewStyle={state.preferences.viewStyle}
          onToggleViewStyle={handleToggleViewStyle}
          studentName={state.preferences.studentName}
          studentClass={state.preferences.studentClass}
          targetExamYear={state.preferences.targetExamYear}
          credits={state.credits}
          onOpenWalkthrough={() => setWalkthroughOpen(true)}
          onOpenCustomize={() => setCustomizeOpen(true)}
          onOpenHT={() => setHtOpen(true)}
          onLogout={handleLogout}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            onOpenMenu={() => setSidebarOpen(true)}
            onNavigate={handleNavigate}
            examGoal={state.preferences.examGoal}
            onChangeExamGoal={(examGoal) => handleUpdatePrefsSynced({ examGoal })}
            targetYear={state.preferences.targetExamYear}
            onChangeTargetYear={(targetExamYear) =>
              handleUpdatePrefsSynced({ targetExamYear })
            }
            viewStyle={state.preferences.viewStyle}
            onToggleViewStyle={handleToggleViewStyle}
            onOpenCustomize={() => setCustomizeOpen(true)}
            onOpenHT={() => setHtOpen(true)}
            language={state.preferences.language}
          />

          <main className="flex-1 overflow-x-hidden">
            <ErrorBoundary
              key={activeRoute}
              fallbackLabel="Section could not load"
              onResetRoute={() => setActiveRoute("home")}
            >
              {renderView()}
            </ErrorBoundary>
          </main>
        </div>

      <CustomizationModal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        state={state}
        onUpdatePrefs={handleUpdatePrefsSynced}
        onResetAll={handleResetAll}
        onImportJson={importStateJson}
        onLogout={handleLogout}
      />

      <WalkthroughModal
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        language={state.preferences.language}
        onNavigate={handleNavigate}
      />

      <HTAssistant
        open={htOpen}
        onOpenChange={setHtOpen}
        state={state}
        activeRoute={activeRoute}
        focusRunning={focusRunning}
        onNavigate={handleNavigate}
        onOpenCustomize={() => setCustomizeOpen(true)}
        onSetFocusRunning={setFocusRunning}
        onAddTask={(text, sub) => addTask(text, sub ?? "General")}
        onDeleteTask={deleteTask}
        onChangeLanguage={(language) => handleUpdatePrefsSynced({ language })}
        onChangeAccent={(accentTheme) => handleUpdatePrefsSynced({ accentTheme })}
        onChangeTargetYear={(targetExamYear) =>
          handleUpdatePrefsSynced({ targetExamYear })
        }
        onUpdatePreferences={handleUpdatePrefsSynced}
        onAddFlashcard={addCustomFlashcard}
        onDeleteFlashcard={deleteCustomFlashcard}
        onSaveTheory={upsertCustomTheory}
        onUpsertPaper={upsertCustomPaper}
        onDeletePaper={deleteCustomPaper}
        onUpdateBiweeklyTest={updateBiweeklyTest}
        onSetChapterStatus={setChapterStatus}
        onAddMistake={addMistake}
        onAddCustomSubject={addCustomSubject}
      />
      </div>
    </ErrorBoundary>
  );
}
