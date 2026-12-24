import type { ExamType } from "../types";
import type { RankEstimate } from "./rankEstimator";

export interface CollegePredictionOption {
  college: string;
  branches: string[];
  tier: "Dream" | "Realistic" | "Safe" | "Backup";
  cutoffHint: string;
}

export interface CollegePredictionResult {
  headline: string;
  headlineHi: string;
  summary: string;
  summaryHi: string;
  disclaimer: string;
  disclaimerHi: string;
  colleges: CollegePredictionOption[];
}

export function predictJeeAdvancedColleges(
  est: RankEstimate
): CollegePredictionResult {
  const disclaimer =
    "Estimate based on General (OPEN) JoSAA CRL trends (~2.5L pool). Category, female-only & PwD ranks differ.";
  const disclaimerHi =
    "Ye estimate General (OPEN) JoSAA CRL trends par based hai. OBC/SC/ST/EWS aur Female-only quota ke cutoffs alag hote hain.";

  if (!est.qualified) {
    return {
      headline: "Not Qualified for IIT Counselling",
      headlineHi: "Abhi IIT Seat ke liye Qualify nahi hua",
      summary: `Score ${est.scorePct}% is below the ~28% CRL qualifying cutoff. Need ~${est.marksToQualify} more marks to enter IIT counselling.`,
      summaryHi: `${est.scorePct}% score ~28% CRL cutoff se kam hai. IIT counselling ke liye ~${est.marksToQualify} aur marks chahiye.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        {
          college: "Focus Target: Cross ~28% Cutoff",
          branches: ["Unlock CRL Rank first", "Stop negative guessing (-2 in Multi-correct)"],
          tier: "Safe",
          cutoffHint: "≥ 28% (~101/360 or ~51/180)",
        },
        {
          college: "Parallel Backup via JEE Main",
          branches: ["NITs", "IIITs", "DTU / NSUT", "State Govt Colleges"],
          tier: "Backup",
          cutoffHint: "Aim 97%+ile in Main",
        },
      ],
    };
  }

  const r = est.airNumeric;

  if (r <= 250) {
    return {
      headline: "Top 3 Old IITs · CSE Zone",
      headlineHi: "Top 3 Old IITs · CSE Zone",
      summary: `Projected ${est.airText} puts you in India's topmost IIT Computer Science bracket.`,
      summaryHi: `${est.airText} ke saath aap desh ke top IIT CSE bracket mein ho.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIT Bombay", branches: ["CSE", "Electrical Engg (EE)"], tier: "Dream", cutoffHint: "AIR ~68 (CSE) · ~460 (EE)" },
        { college: "IIT Delhi", branches: ["CSE", "Maths & Computing"], tier: "Realistic", cutoffHint: "AIR ~116 (CSE) · ~310 (MnC)" },
        { college: "IIT Madras", branches: ["CSE", "EE"], tier: "Safe", cutoffHint: "AIR ~159 (CSE)" },
      ],
    };
  }

  if (r <= 1000) {
    return {
      headline: "Old IITs · CSE / EE / MnC Zone",
      headlineHi: "Old IITs · CSE / EE / MnC Zone",
      summary: `Projected ${est.airText} unlocks top circuital branches in Old IITs and CSE in Roorkee/Guwahati/Hyderabad.`,
      summaryHi: `${est.airText} se Old IITs ki top circuital branches aur Roorkee/Guwahati/Hyderabad CSE mil sakti hai.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIT Kanpur / Kharagpur", branches: ["CSE", "Maths & Computing"], tier: "Dream", cutoffHint: "AIR ~250–450" },
        { college: "IIT Roorkee / Guwahati", branches: ["CSE", "Data Science & AI"], tier: "Realistic", cutoffHint: "AIR ~480–700" },
        { college: "IIT Bombay / Delhi / Madras", branches: ["Electrical", "Aerospace", "Mechanical"], tier: "Safe", cutoffHint: "AIR ~450–1,400" },
      ],
    };
  }

  if (r <= 3000) {
    return {
      headline: "Old & Gen-2 IITs · Top Branches",
      headlineHi: "Old & Gen-2 IITs · Top Branches",
      summary: `Projected ${est.airText} gives strong choices across IIT Core/Circuital and Gen-2 IIT CSE.`,
      summaryHi: `${est.airText} par Old IITs ki core/circuital aur Gen-2 IITs ki CSE mil sakti hai.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIT Hyderabad / BHU / Indore", branches: ["CSE", "ECE"], tier: "Dream", cutoffHint: "AIR ~650–1,800" },
        { college: "IIT Ropar / Gandhinagar / Mandi", branches: ["CSE", "Data Science"], tier: "Realistic", cutoffHint: "AIR ~1,800–3,200" },
        { college: "IIT Kanpur / KGP / Roorkee", branches: ["Mechanical", "Chemical", "Civil"], tier: "Safe", cutoffHint: "AIR ~2,000–5,500" },
      ],
    };
  }

  if (r <= 7000) {
    return {
      headline: "IIT Core & Newer IIT CSE Zone",
      headlineHi: "IIT Core & Newer IIT CSE Zone",
      summary: `Projected ${est.airText} opens CSE/EE in newer IITs and strong Mechanical/Chemical/Civil options in top IITs.`,
      summaryHi: `${est.airText} par naye IITs ki CSE/EE aur Old IITs ki Mechanical/Chemical/Civil mil sakti hai.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIT Patna / Jodhpur / Bhubaneswar", branches: ["CSE", "AI & Data Science"], tier: "Dream", cutoffHint: "AIR ~2,800–5,000" },
        { college: "IIT Tirupati / Palakkad / Dharwad", branches: ["CSE", "Electrical"], tier: "Realistic", cutoffHint: "AIR ~4,500–7,500" },
        { college: "IIT Roorkee / Guwahati / BHU", branches: ["Chemical", "Civil", "Metallurgy"], tier: "Safe", cutoffHint: "AIR ~5,000–9,500" },
      ],
    };
  }

  if (r <= 15000) {
    return {
      headline: "IIT Seat Likely · Newer IITs & Core",
      headlineHi: "IIT Seat Likely · Newer IITs & Core",
      summary: `Projected ${est.airText} puts you in range for Electrical/Mechanical at newer IITs or niche branches at older IITs.`,
      summaryHi: `${est.airText} par naye IITs mein EE/Mechanical ya Old IITs mein niche branches mil sakti hain.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIT Goa / Jammu / Bhilai", branches: ["Electrical", "Mechanical"], tier: "Dream", cutoffHint: "AIR ~7,500–12,500" },
        { college: "IIT ISM Dhanbad / BHU / Kharagpur", branches: ["Mining", "Metallurgy", "Ceramic / Naval"], tier: "Realistic", cutoffHint: "AIR ~9,000–15,500" },
        { college: "IIT Tirupati / Palakkad / Dharwad", branches: ["Civil", "Chemical", "BS Programs"], tier: "Safe", cutoffHint: "AIR ~11,000–17,000" },
      ],
    };
  }

  if (r <= 24000) {
    return {
      headline: "Borderline IIT Seat (Late Rounds)",
      headlineHi: "Borderline IIT Seat (Late Rounds)",
      summary: `Projected ${est.airText} is qualified CRL, right at the tail of General IIT seats (5-yr/BS programs).`,
      summaryHi: `${est.airText} CRL qualified hai, par General IIT closing (~17k–20k) ke bilkul kinare hai.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIT Jammu / Bhilai / Dharwad / Goa", branches: ["Civil", "Material Engg", "BS / Dual"], tier: "Dream", cutoffHint: "AIR ~15,000–20,000" },
        { college: "IITISM Dhanbad / Old IIT BS", branches: ["Applied Geology", "Mining Machinery", "Chemistry BS"], tier: "Realistic", cutoffHint: "AIR ~16,000–22,000" },
        { college: "Strong JEE Main Backup", branches: ["NIT Core / IIIT ECE", "DTU / NSUT"], tier: "Backup", cutoffHint: "Safer via JEE Main" },
      ],
    };
  }

  return {
    headline: "Qualified CRL · Push Higher for IIT Seat",
    headlineHi: "CRL Qualified · IIT Seat ke liye aur Push Karo",
    summary: `You cleared the CRL cutoff (${est.airText}), but General IIT seats typically close near AIR ~17,000–20,000. Improve accuracy for a guaranteed IIT seat.`,
    summaryHi: `Aapne CRL cutoff clear kar liya (${est.airText}), par General IIT seats aam taur par AIR ~17k–20k par close hoti hain.`,
    disclaimer,
    disclaimerHi,
    colleges: [
      { college: "Target Next: Top 15,000 AIR", branches: ["Add +15 to +25 marks", "Master Multi-Correct accuracy"], tier: "Dream", cutoffHint: "Aim ≥ 38% score" },
      { college: "Category / Female Pool", branches: ["Newer IITs may open depending on quota"], tier: "Safe", cutoffHint: "Varies by JoSAA quota" },
      { college: "Top Backup via JEE Main", branches: ["NITs", "IIITs", "GFTIs"], tier: "Backup", cutoffHint: "Strong Main score" },
    ],
  };
}

export function predictJeeMainColleges(
  est: RankEstimate
): CollegePredictionResult {
  const p = parseFloat(est.percentile);
  const disclaimer =
    "Estimate based on General (OPEN) Other-State JoSAA trends (~14.5L candidates). Home-State & category quotas widen options.";
  const disclaimerHi =
    "Ye estimate General (OPEN) Other-State JoSAA trends par based hai. Home-State aur category quota se aur colleges mil sakte hain.";

  if (p >= 99.6) {
    return {
      headline: "Top NITs & IIITs · CSE Zone",
      headlineHi: "Top NITs & IIITs · CSE Zone",
      summary: `${p.toFixed(2)}%ile (${est.airText}) unlocks Computer Science at India's premier NITs & IIITs.`,
      summaryHi: `${p.toFixed(2)}%ile (${est.airText}) par desh ke top NITs aur IIITs mein CSE mil sakti hai.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "NIT Trichy / Surathkal / Warangal", branches: ["CSE", "IT / AI"], tier: "Dream", cutoffHint: "AIR ~1,100–3,500" },
        { college: "IIIT Allahabad / IIIT Bangalore", branches: ["IT", "CSE"], tier: "Realistic", cutoffHint: "AIR ~3,500–6,500" },
        { college: "DTU / NSUT Delhi", branches: ["CSE", "Software Engg"], tier: "Safe", cutoffHint: "AIR ~4,500–9,000" },
      ],
    };
  }

  if (p >= 99.0) {
    return {
      headline: "Tier-1 NITs · CSE / ECE Zone",
      headlineHi: "Tier-1 NITs · CSE / ECE Zone",
      summary: `${p.toFixed(2)}%ile (${est.airText}) gives top-tier NIT circuital seats and CSE at strong NITs/IIITs.`,
      summaryHi: `${p.toFixed(2)}%ile (${est.airText}) par top NITs ki ECE/EE aur achhe NITs/IIITs ki CSE mil sakti hai.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "NIT Allahabad / Rourkela / Calicut", branches: ["CSE", "ECE"], tier: "Dream", cutoffHint: "AIR ~4,500–10,000" },
        { college: "NIT Jaipur / Nagpur / Kurukshetra", branches: ["CSE", "IT", "ECE"], tier: "Realistic", cutoffHint: "AIR ~7,000–14,500" },
        { college: "NIT Trichy / Surathkal / Warangal", branches: ["Electrical", "Mechanical"], tier: "Safe", cutoffHint: "AIR ~8,000–16,000" },
      ],
    };
  }

  if (p >= 97.5) {
    return {
      headline: "Good NITs & IIITs · Core / ECE Zone",
      headlineHi: "Good NITs & IIITs · Core / ECE Zone",
      summary: `${p.toFixed(2)}%ile (${est.airText}) puts you in solid NIT/IIIT branches and top state engineering colleges.`,
      summaryHi: `${p.toFixed(2)}%ile (${est.airText}) par NITs/IIITs ki ECE/Core aur top state colleges mil sakte hain.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIIT Gwalior / Lucknow / Jabalpur", branches: ["IT", "CSE", "ECE"], tier: "Dream", cutoffHint: "AIR ~12,000–25,000" },
        { college: "NIT Surat / Bhopal / Durgapur / Jamshedpur", branches: ["ECE", "Electrical", "Mechanical"], tier: "Realistic", cutoffHint: "AIR ~16,000–34,000" },
        { college: "NIT Jalandhar / Hamirpur / Silchar", branches: ["Mechanical", "Chemical", "Civil"], tier: "Safe", cutoffHint: "AIR ~25,000–45,000" },
      ],
    };
  }

  if (p >= 94.0) {
    return {
      headline: "Newer NITs, IIITs & GFTIs Zone",
      headlineHi: "Newer NITs, IIITs & GFTIs Zone",
      summary: `${p.toFixed(2)}%ile (${est.airText}) clears Advanced cutoff and opens newer NITs, IIITs & GFTIs.`,
      summaryHi: `${p.toFixed(2)}%ile (${est.airText}) se Advanced qualify hai aur naye NITs/IIITs/GFTIs mil sakte hain.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "IIIT Ranchi / Bhagalpur / Una / Kota", branches: ["CSE", "ECE"], tier: "Dream", cutoffHint: "AIR ~30,000–52,000" },
        { college: "NIT Patna / Raipur / Agartala / Meghalaya", branches: ["Civil", "Chemical", "Metallurgy"], tier: "Realistic", cutoffHint: "AIR ~40,000–75,000" },
        { college: "BIT Mesra / PEC / GFTIs", branches: ["ECE", "Mechanical", "Production"], tier: "Safe", cutoffHint: "AIR ~45,000–90,000" },
      ],
    };
  }

  if (p >= 85.0) {
    return {
      headline: "State Govt & Top Private Colleges",
      headlineHi: "State Govt & Top Private Colleges",
      summary: `${p.toFixed(2)}%ile (${est.airText}) is close to Advanced cutoff (~93.2%ile). Push +10% to unlock NITs.`,
      summaryHi: `${p.toFixed(2)}%ile (${est.airText}) Advanced cutoff (~93.2%ile) ke paas hai. NITs ke liye thoda aur push karo.`,
      disclaimer,
      disclaimerHi,
      colleges: [
        { college: "GFTIs (CSAB Special Rounds)", branches: ["Mechanical", "Civil", "Electrical"], tier: "Dream", cutoffHint: "AIR ~75,000–1,40,000" },
        { college: "State Govt Colleges (Home State)", branches: ["CSE / IT", "ECE"], tier: "Realistic", cutoffHint: "AKTU / MP / Rajasthan / WB pools" },
        { college: "Private Tier-2 / Deemed Universities", branches: ["CSE", "AI-ML", "ECE"], tier: "Backup", cutoffHint: "Direct / JEE Score merit" },
      ],
    };
  }

  return {
    headline: "Below NIT / Advanced Cutoff Zone",
    headlineHi: "NIT / Advanced Cutoff se Neeche",
    summary: `At ${p.toFixed(2)}%ile (${est.airText}), focus on high-ROI NCERT chapters to reach 93.2%+ (Advanced) and 97%+ (NITs).`,
    summaryHi: `${p.toFixed(2)}%ile (${est.airText}) par abhi NIT General seat mushkil hai. Pehle high-ROI chapters se 93.2%+ target karo.`,
    disclaimer,
    disclaimerHi,
    colleges: [
      { college: "Next Milestone: 93.2%ile", branches: ["Qualify for JEE Advanced", "Need ~" + est.marksToQualify + " more marks"], tier: "Dream", cutoffHint: "≥ ~92/300" },
      { college: "State / Private Engineering", branches: ["CSE", "IT", "ECE"], tier: "Backup", cutoffHint: "State counselling & scholarships" },
    ],
  };
}

export function predictCollegesForExam(
  exam: ExamType,
  est: RankEstimate
): CollegePredictionResult {
  return exam === "advanced"
    ? predictJeeAdvancedColleges(est)
    : predictJeeMainColleges(est);
}
