import type { AppState, ExamType, RouteId, Subject } from "../types";
import type { HTAction } from "../components/HTAssistant";
import { ALL_CHAPTERS } from "../data/syllabusData";

interface LocalHTResult {
  reply: string;
  actions: HTAction[];
}

function findChapterInText(text: string) {
  const lower = text.toLowerCase();
  return ALL_CHAPTERS.find(
    (c) =>
      lower.includes(c.name.toLowerCase()) ||
      lower.includes(c.id.toLowerCase()) ||
      (c.name.split(" ")[0].length >= 5 &&
        lower.includes(c.name.split(" ")[0].toLowerCase()))
  );
}

function detectSubject(text: string): Subject | undefined {
  const lower = text.toLowerCase();
  if (/phys|फ़िज़िक्स|फिजिक्स|electro|kinemat|newton|rotat|optic|thermo|magnet|wave/.test(lower)) {
    return "Physics";
  }
  if (/chem|केमिस्ट्री|mole|atom|organic|inorganic|bond|equilib|acid|redox/.test(lower)) {
    return "Chemistry";
  }
  if (/math|मैथ|calculus|integr|deriv|matrix|vector|probab|quad|trig|seq/.test(lower)) {
    return "Maths";
  }
  return undefined;
}

const ROUTE_MATCHERS: Array<{ pattern: RegExp; route: RouteId; labelEn: string; labelHi: string }> = [
  { pattern: /practice\s*log|प्रैक्टिस\s*लॉग/, route: "practice-log", labelEn: "Practice Log", labelHi: "Practice Log" },
  { pattern: /study\s*hours?|स्टडी\s*आवर्स|पढ़ाई\s*के\s*घंटे/, route: "study-hours", labelEn: "Study Hours", labelHi: "Study Hours" },
  { pattern: /test\s*analysis|overall\s*analysis|विश्लेषण|ओवरऑल\s*एनालिसिस|rank/, route: "test-analysis", labelEn: "Overall Test Analysis", labelHi: "टेस्ट एनालिसिस" },
  { pattern: /jee\s*adv.*test|adv.*paper|एडवांस्ड\s*टेस्ट|एडवांस्ड\s*पेपर/, route: "test-series-advanced", labelEn: "JEE Advanced Tests", labelHi: "JEE Advanced टेस्ट" },
  { pattern: /jee\s*main.*test|मेन\s*टेस्ट/, route: "test-series-main", labelEn: "JEE Main Tests", labelHi: "JEE Main टेस्ट" },
  { pattern: /test\s*series|mock\s*test|टेस्ट\s*सीरीज़|मॉक\s*टेस्ट/, route: "test-series", labelEn: "Test Series Hub", labelHi: "टेस्ट सीरीज़ हब" },
  { pattern: /flash\s*card|फ़्लैश\s*कार्ड|फ्लैश\s*कार्ड/, route: "flash-cards", labelEn: "Flash Cards", labelHi: "फ्लैश कार्ड्स" },
  { pattern: /mind\s*map|माइंड\s*मैप/, route: "mind-maps", labelEn: "Mind Maps", labelHi: "माइंड मैप्स" },
  { pattern: /priority\s*map|प्रायोरिटी\s*मैप/, route: "priority-map", labelEn: "Chapter Priority Map", labelHi: "प्रायोरिटी मैप" },
  { pattern: /topic\s*list|टॉपिक\s*लिस्ट/, route: "topic-lists", labelEn: "Topic Lists", labelHi: "टॉपिक लिस्ट" },
  { pattern: /formula|फ़ॉर्मूला|फॉर्मूला/, route: "formula-sheets", labelEn: "Formula Sheets", labelHi: "फ़ॉर्मूला शीट्स" },
  { pattern: /mistake|गलति|डायरी/, route: "mistakes-journal", labelEn: "Mistakes Journal", labelHi: "गलतियों की डायरी" },
  { pattern: /daily\s*plan|डेली\s*प्लान|प्लान/, route: "daily-plan", labelEn: "My Daily Plan", labelHi: "डेली प्लान" },
  { pattern: /focus\s*mode|फोकस\s*मोड/, route: "focus-mode", labelEn: "Focus Mode", labelHi: "फोकस मोड" },
  { pattern: /doubt\s*solver|डाउट\s*सॉल्वर/, route: "doubt-solver", labelEn: "Doubt Solver", labelHi: "डाउट सॉल्वर" },
  { pattern: /rank\s*booster|रैंक\s*बूस्टर/, route: "rank-booster", labelEn: "Rank Booster", labelHi: "रैंक बूस्टर" },
  { pattern: /note|नोट्स/, route: "notes-library", labelEn: "Notes Library", labelHi: "नोट्स लाइब्रेरी" },
  { pattern: /pyq/, route: "pyq-papers", labelEn: "PYQ Papers", labelHi: "PYQ पेपर्स" },
  { pattern: /profile|प्रोफ़ाइल|प्रोफाइल/, route: "profile", labelEn: "My Profile", labelHi: "मेरी प्रोफ़ाइल" },
  { pattern: /home|होम|dashboard|डैशबोर्ड/, route: "home", labelEn: "Home Dashboard", labelHi: "होम डैशबोर्ड" },
];

export function runLocalHTFallback(
  rawText: string,
  state: AppState,
  hasImage: boolean
): LocalHTResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const isHi = state.preferences.language === "hi";
  const actions: HTAction[] = [];
  const notes: string[] = [];

  // 1. Language switching
  if (/(switch|change|set|karo|करो|बदलो|लगाओ|रखो).*(hinglish|hindi|हिन्दी|हिंग्लिश)|^(hinglish|hindi|हिन्दी|हिंग्लिश)$/i.test(text)) {
    actions.push({ type: "set_language", value: "hi", label: "Language: Hinglish" });
    notes.push("App ko Hinglish mein switch kar diya hai!");
  } else if (/(switch|change|set|karo|करो|बदलो|लगाओ|रखो).*(english|इंग्लिश)|^(english|इंग्लिश)$/i.test(text)) {
    actions.push({ type: "set_language", value: "en", label: "Language: English" });
    notes.push("Switched the app to English!");
  }

  // 2. Accent / Theme switching
  const accentMap: Array<[RegExp, "lime" | "blue" | "amber" | "purple" | "emerald"]> = [
    [/\b(blue|sky|cyan|नीला|ब्लू)\b/, "blue"],
    [/\b(amber|gold|yellow|पीला|गोल्ड)\b/, "amber"],
    [/\b(purple|violet|बैंगनी|पर्पल)\b/, "purple"],
    [/\b(emerald|mint|हरा|ग्रीन|green)\b/, "emerald"],
    [/\b(lime|लाइम)\b/, "lime"],
  ];
  if (/(theme|accent|color|colour|रंग|थीम)/.test(lower)) {
    for (const [re, theme] of accentMap) {
      if (re.test(lower)) {
        actions.push({ type: "set_accent", value: theme, label: `Theme: ${theme}` });
        notes.push(isHi ? `Theme ${theme} set kar di!` : `Updated theme to ${theme}.`);
        break;
      }
    }
    if (/customize|कस्टमाइज़|settings|सेटिंग/.test(lower)) {
      actions.push({ type: "open_customize", label: "Opened Customize" });
    }
  }

  // 3. Target year
  const yrMatch = lower.match(/\b(2027|2028|2029|2030)\b/);
  if (yrMatch && /(target|year|टारगेट|साल|set|change|karo|करो)/.test(lower)) {
    actions.push({
      type: "set_target_year",
      value: yrMatch[1],
      label: `Target: ${yrMatch[1]}`,
    });
    notes.push(isHi ? `Target year ${yrMatch[1]} set kar diya.` : `Set target year to ${yrMatch[1]}.`);
  }

  // 4. Focus timer start/pause
  if (/(start|resume|begin|शुरू|चालू|on).*(focus|timer|फोकस|टाइमर)|(focus|timer|फोकस|टाइमर).*(start|resume|शुरू|चालू)/.test(lower)) {
    actions.push({ type: "start_focus", label: "Focus Started" });
    notes.push(isHi ? "Focus timer shuru kar diya — padhai shuru!" : "Focus timer started! Stay locked in.");
  } else if (/(pause|stop|रोक|बंद|off).*(focus|timer|फोकस|टाइमर)|(focus|timer|फोकस|टाइमर).*(pause|stop|रोक|बंद)/.test(lower)) {
    actions.push({ type: "pause_focus", label: "Focus Paused" });
    notes.push(isHi ? "Focus timer rok diya." : "Focus timer paused.");
  }

  // 5. Add Task
  const taskMatch = text.match(/(?:add\s+task|task\s*:|टास्क\s+जोड़ो|टास्क\s*:)\s*(.+)/i);
  if (taskMatch && taskMatch[1].trim()) {
    const taskText = taskMatch[1].trim();
    actions.push({
      type: "add_task",
      value: taskText,
      subject: detectSubject(taskText) || "General",
      label: `Task Added`,
    });
    notes.push(
      isHi
        ? `Daily Plan mein task jod diya: "${taskText}"`
        : `Added to your Daily Plan: "${taskText}"`
    );
  }

  // 6. Add Flashcard (supports both English & Hindi word order)
  if (
    /(add|create|make|जोड़ो|बनाओ|डालो).*(flash\s*card|फ़्लैश\s*कार्ड|फ्लैश\s*कार्ड)|(flash\s*card|फ़्लैश\s*कार्ड|फ्लैश\s*कार्ड).*(add|create|make|जोड़ो|बनाओ|डालो)/.test(
      lower
    )
  ) {
    const ch = findChapterInText(text) || ALL_CHAPTERS[0];
    const exam: ExamType = /adv|एडवांस्ड/.test(lower) ? "advanced" : "main";
    actions.push({
      type: "add_flashcard",
      payload: {
        chapter: ch.name,
        exam,
        kind: "Concept",
        front: text.replace(/^(add|create|make|जोड़ो|बनाओ|डालो)\s*/i, "").trim().slice(0, 120),
        back: `Quick revision card for ${ch.name} (${exam === "advanced" ? "JEE Advanced" : "JEE Main"}). Edit or add more details anytime in Flash Cards!`,
      },
      label: `Card Added (${ch.name})`,
    });
    notes.push(
      isHi
        ? `${ch.name} (${exam === "advanced" ? "JEE Advanced" : "JEE Main"}) mein flashcard jod diya!`
        : `Added a flashcard to ${ch.name} (${exam === "advanced" ? "JEE Advanced" : "JEE Main"}).`
    );
  }

  // 7. Add Theory Note (supports both English & Hindi word order)
  if (
    /(add|save|write|जोड़ो|लिखो|सेव|डालो).*(theory|थ्योरी)|(theory|थ्योरी).*(add|save|write|जोड़ो|लिखो|सेव|डालो)/.test(
      lower
    )
  ) {
    const ch = findChapterInText(text);
    const sub = detectSubject(text) || ch?.subject || "Physics";
    actions.push({
      type: "save_theory",
      payload: {
        title: ch ? `${ch.name} — Quick Note` : "HT Quick Theory Note",
        subject: sub,
        chapter: ch?.name,
        content: text,
        exam: /adv|एडवांस्ड/.test(lower) ? "advanced" : "main",
      },
      label: "Theory Saved",
    });
    notes.push(
      isHi
        ? "Theory note save ho gaya — Notes Library mein dekh sakte ho!"
        : "Saved your theory note! View it in Notes Library."
    );
  }

  // 8. Update 15-day Biweekly Test
  if (/biweekly|15[\s-]*day|बायवीकली/.test(lower)) {
    const qMatch = lower.match(/(\d{1,3})\s*(q|qs|questions?|सवाल|प्रश्न)/);
    const mMatch = lower.match(/(\d{1,3})\s*(m|min|mins|minute|minutes|मिनट)/);
    const exam: ExamType | undefined = /adv|एडवांस्ड/.test(lower)
      ? "advanced"
      : /main|मेन/.test(lower)
      ? "main"
      : undefined;
    const ch = findChapterInText(text);
    const payload: Record<string, unknown> = {};
    if (qMatch) payload.totalQuestions = Number(qMatch[1]);
    if (mMatch) payload.durationMinutes = Number(mMatch[1]);
    if (exam) payload.exam = exam;
    if (ch) payload.chapterNames = [ch.name];
    if (Object.keys(payload).length > 0) {
      actions.push({ type: "update_biweekly_test", payload, label: "Biweekly Updated" });
      notes.push(
        isHi
          ? "15-day biweekly test update kar diya!"
          : "Updated your 15-day biweekly test settings!"
      );
    }
  }

  // 9. Navigation commands (only when no conflicting content action or user asked to open/show)
  if (
    actions.length === 0 ||
    /(open|show|go\s*to|khole?|खोलो|दिखाओ|ले\s*चलो)/.test(lower)
  ) {
    for (const m of ROUTE_MATCHERS) {
      if (m.pattern.test(lower)) {
        actions.push({
          type: "navigate",
          target: m.route,
          label: isHi ? `${m.labelHi} खोला` : `Opened ${m.labelEn}`,
        });
        notes.push(isHi ? `${m.labelHi} khol diya!` : `Opened ${m.labelEn}.`);
        break;
      }
    }
  }

  // 10. Status / Progress summary
  if (actions.length === 0 && /(status|progress|score|report|कितनी पढ़ाई|प्रोग्रेस|हाल)/.test(lower)) {
    const hrs = (state.focusSecondsToday / 3600).toFixed(1);
    const done = state.tasks.filter((t) => t.done).length;
    const total = state.tasks.length;
    const prac = state.practiceLogs.reduce((s, p) => s + p.questionsCount, 0);
    return {
      reply: isHi
        ? `Aaj ki report:\n• Focus time: ${hrs} hrs\n• Tasks done: ${done}/${total}\n• Questions logged: ${prac}\n• Day streak: ${state.dayStreak} | Season XP: ${state.seasonXp}`
        : `Today's snapshot:\n• Focus time: ${hrs} hrs\n• Tasks done: ${done}/${total}\n• Questions logged: ${prac}\n• Day streak: ${state.dayStreak} | Season XP: ${state.seasonXp}`,
      actions: [],
    };
  }

  if (actions.length > 0) {
    return { reply: notes.join(" "), actions };
  }

  // 11. Honest friendly reply for open-ended AI chat / photo questions on static Vercel
  if (hasImage) {
    return {
      reply: isHi
        ? "Photo se doubt solve karne ke liye AI backend server chahiye hota hai, jo is free Vercel link par active nahi hai. App ke andar saare controls, tests, flashcards, study hours aur practice log bilkul free kaam kar rahe hain! (Bolo: 'Test Series खोलो', 'Focus शुरू करो', 'Hinglish करो', ya 'Add task ...')"
        : "Solving questions from photos requires the live AI backend server, which isn't running on this free static host. All app controls, tests, flashcards, study hours, and practice logs work completely here! Try: 'Open Test Series', 'Start focus', 'Switch to Hinglish', or 'Add task Revise Electrostatics'.",
      actions: [],
    };
  }

  return {
    reply: isHi
      ? "Main offline/fast mode mein chal raha hoon (is Vercel link par cloud AI server nahi hai). Phir bhi main pura app control kar sakta hoon! Try karo:\n• 'Test Series खोलो' / 'Practice Log खोलो' / 'Study Hours खोलो'\n• 'Focus शुरू करो' / 'Focus रोको'\n• 'Hinglish करो' / 'English करो'\n• 'Theme blue करो'\n• 'Add task Electrostatics 20 Qs'\n• 'Status दिखाओ'"
      : "I'm running in fast local mode here (the cloud AI server isn't active on this free static host). I can still control the whole app instantly! Try:\n• 'Open Test Series' / 'Open Practice Log' / 'Open Study Hours'\n• 'Start focus' / 'Pause focus'\n• 'Switch to Hinglish' / 'Switch to English'\n• 'Set theme blue' / 'Set target 2027'\n• 'Add task Electrostatics 20 Qs'\n• 'Show my progress'",
    actions: [],
  };
}
