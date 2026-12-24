import type { ExamType } from "../types";

export interface RankEstimate {
  qualified: boolean;
  statusLabel: string;
  statusLabelHi: string;
  percentile: string;
  airText: string;
  airNumeric: number;
  poolSize: number;
  poolLabel: string;
  poolLabelHi: string;
  band: string;
  bandHi: string;
  marksToQualify: number;
  scorePct: number;
}

/**
 * Realistic JEE Main percentile & AIR curve (~14.5 lakh unique candidates).
 * Differentiates negative / zero / low scores smoothly instead of clamping flatly.
 */
export function estimateJeeMainRank(
  score: number,
  totalMarks: number
): RankEstimate {
  const safeTotal = Math.max(1, totalMarks);
  const pct = (score / safeTotal) * 100;
  const pool = 1450000;
  const cutoffPct = 30.5; // ~93.2%ile General Advanced-qualifying zone

  let p: number;
  if (pct >= 85) p = 99.75 + (Math.min(100, pct) - 85) / 15 * 0.24;
  else if (pct >= 70) p = 99.1 + ((pct - 70) / 15) * 0.65;
  else if (pct >= 55) p = 97.2 + ((pct - 55) / 15) * 1.9;
  else if (pct >= 40) p = 92.5 + ((pct - 40) / 15) * 4.7;
  else if (pct >= 25) p = 80.0 + ((pct - 25) / 15) * 12.5;
  else if (pct >= 12) p = 58.0 + ((pct - 12) / 13) * 22.0;
  else if (pct >= 0) p = 20.0 + (pct / 12) * 38.0;
  else if (pct >= -10) p = 6.0 + ((pct + 10) / 10) * 14.0;
  else p = Math.max(0.5, 6.0 + ((Math.max(-25, pct) + 10) / 15) * 5.5);

  p = Math.min(99.99, Math.max(0.5, p));
  const airNum = Math.min(
    pool - 100,
    Math.max(100, Math.round(pool * (1 - p / 100)))
  );
  const qualified = p >= 93.2;
  const cutoffMarks = Math.ceil((cutoffPct / 100) * safeTotal);
  const marksToQualify = Math.max(0, cutoffMarks - Math.round(score));

  let band = "Below cutoff — build core chapters";
  let bandHi = "कटऑफ से नीचे — बेसिक चैप्टर्स मजबूत करें";
  let statusLabel = "Not Qualified for Adv";
  let statusLabelHi = "Advanced के लिए क्वालिफ़ाई नहीं";

  if (p >= 99.5) {
    band = "Top NIT CSE / IIIT-H zone";
    bandHi = "टॉप NIT CSE / IIIT ज़ोन";
    statusLabel = "Top Percentile";
    statusLabelHi = "टॉप पर्सेंटाइल";
  } else if (p >= 99) {
    band = "Top NIT / IIIT zone";
    bandHi = "टॉप NIT / IIIT ज़ोन";
    statusLabel = "Qualified (High AIR)";
    statusLabelHi = "क्वालिफ़ाइड (बेहतरीन AIR)";
  } else if (p >= 93.2) {
    band = "Qualified for JEE Advanced";
    bandHi = "JEE Advanced के लिए क्वालिफ़ाइड";
    statusLabel = "Qualified";
    statusLabelHi = "क्वालिफ़ाइड";
  } else if (p >= 80) {
    band = "Close to Advanced cutoff";
    bandHi = "Advanced कटऑफ के करीब";
  } else if (pct < 0) {
    band = "Negative net score — reduce guessing";
    bandHi = "नेगेटिव स्कोर — तुक्के और नेगेटिव मार्किंग घटाएँ";
  }

  return {
    qualified,
    statusLabel,
    statusLabelHi,
    percentile: p.toFixed(2),
    airText: `~${airNum.toLocaleString("en-IN")}`,
    airNumeric: airNum,
    poolSize: pool,
    poolLabel: "14.5 lakh candidates",
    poolLabelHi: "14.5 लाख उम्मीदवार",
    band,
    bandHi,
    marksToQualify,
    scorePct: Math.round(pct * 10) / 10,
  };
}

/**
 * Realistic JEE Advanced CRL curve (~2,50,000 qualified pool).
 * Honest qualifying cutoff (~28% aggregate): negative/low scores show
 * "Not Qualified (No CRL)" plus a smoothly differentiated estimated pool position
 * so -8 marks and +5 marks never collapse into a flat 2,50,000.
 */
export function estimateJeeAdvancedRank(
  score: number,
  totalMarks: number
): RankEstimate {
  const safeTotal = Math.max(1, totalMarks);
  const pct = (score / safeTotal) * 100;
  const pool = 250000;
  const cutoffPct = 28; // Approximate General CRL aggregate cutoff
  const qualified = pct >= cutoffPct;
  const cutoffMarks = Math.ceil((cutoffPct / 100) * safeTotal);
  const marksToQualify = Math.max(0, cutoffMarks - Math.round(score));

  let airNum: number;
  if (pct >= 78) {
    airNum = 25 + Math.round(((100 - Math.min(100, pct)) / 22) * 325);
  } else if (pct >= 62) {
    airNum = 350 + Math.round(((78 - pct) / 16) * 1850);
  } else if (pct >= 48) {
    airNum = 2200 + Math.round(((62 - pct) / 14) * 5300);
  } else if (pct >= 36) {
    airNum = 7500 + Math.round(((48 - pct) / 12) * 12500);
  } else if (pct >= 28) {
    airNum = 20000 + Math.round(((36 - pct) / 8) * 25000);
  } else if (pct >= 18) {
    airNum = 45000 + Math.round(((28 - pct) / 10) * 50000);
  } else if (pct >= 10) {
    airNum = 95000 + Math.round(((18 - pct) / 8) * 55000);
  } else if (pct >= 2) {
    airNum = 150000 + Math.round(((10 - pct) / 8) * 52000);
  } else if (pct >= -5) {
    airNum = 202000 + Math.round(((2 - pct) / 7) * 30000);
  } else {
    // Smoothly map -5% down to -25% into 2,32,000 .. 2,48,500
    const clampedNeg = Math.max(-25, pct);
    airNum = 232000 + Math.round(((-5 - clampedNeg) / 20) * 16500);
  }

  airNum = Math.min(249200, Math.max(1, airNum));
  const poolPct = Math.min(99.99, Math.max(0.3, ((pool - airNum) / pool) * 100));

  let statusLabel = "Not Qualified (No CRL)";
  let statusLabelHi = "क्वालिफ़ाई नहीं (कोई CRL रैंक नहीं)";
  let band = `Need ~${marksToQualify} more marks for ~28% cutoff`;
  let bandHi = `कटऑफ (~28%) के लिए ~${marksToQualify} और अंक चाहिए`;

  if (pct >= 62) {
    statusLabel = "Qualified · Top IIT";
    statusLabelHi = "क्वालिफ़ाइड · टॉप IIT";
    band = "Top IIT CS / Electrical zone";
    bandHi = "टॉप IIT CS / इलेक्ट्रिकल ज़ोन";
  } else if (pct >= 48) {
    statusLabel = "Qualified · IIT Core";
    statusLabelHi = "क्वालिफ़ाइड · IIT कोर";
    band = "IIT Core / Circuital zone";
    bandHi = "IIT कोर / सर्किटल ज़ोन";
  } else if (pct >= 36) {
    statusLabel = "Qualified · IIT Seat";
    statusLabelHi = "क्वालिफ़ाइड · IIT सीट";
    band = "IIT Selection zone";
    bandHi = "IIT सिलेक्शन ज़ोन";
  } else if (pct >= 28) {
    statusLabel = "Qualified (CRL Rank)";
    statusLabelHi = "क्वालिफ़ाइड (CRL रैंक)";
    band = "Qualifying CRL zone (~28%+)";
    bandHi = "क्वालिफ़ाइंग CRL ज़ोन (~28%+)";
  } else if (pct >= 18) {
    band = `Near cutoff · need ~${marksToQualify} more marks`;
    bandHi = `कटऑफ के करीब · ~${marksToQualify} और अंक चाहिए`;
  } else if (pct < 0) {
    band = `Negative score · cut guessing (+${marksToQualify} needed)`;
    bandHi = `नेगेटिव स्कोर · तुक्के रोकें (+${marksToQualify} अंक चाहिए)`;
  }

  return {
    qualified,
    statusLabel,
    statusLabelHi,
    percentile: poolPct.toFixed(2),
    airText: qualified
      ? `AIR ~${airNum.toLocaleString("en-IN")}`
      : `Est. ~${airNum.toLocaleString("en-IN")}`,
    airNumeric: airNum,
    poolSize: pool,
    poolLabel: "2.5 lakh qualified pool",
    poolLabelHi: "2.5 लाख क्वालिफ़ाइड उम्मीदवार",
    band,
    bandHi,
    marksToQualify,
    scorePct: Math.round(pct * 10) / 10,
  };
}

export function estimateRankForExam(
  exam: ExamType,
  score: number,
  totalMarks: number
): RankEstimate {
  return exam === "advanced"
    ? estimateJeeAdvancedRank(score, totalMarks)
    : estimateJeeMainRank(score, totalMarks);
}
