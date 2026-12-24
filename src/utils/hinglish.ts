/**
 * Lightweight, formula-safe Hinglish adapter for padho Learn Pro.
 * Preserves math/science equations, symbols, units, and variable names verbatim
 * while turning English study phrasing into natural, easy-to-read Roman Hinglish.
 */

const PHRASE_RULES: Array<[RegExp, string]> = [
  // Multi-word JEE study phrases first
  [/\bAlways remember that\b/gi, "Hamesha yaad rakho ki"],
  [/\bAlways remember\b/gi, "Hamesha yaad rakho"],
  [/\bDo not confuse\b/gi, "Confuse mat hona"],
  [/\bDon't confuse\b/gi, "Confuse mat hona"],
  [/\bNever confuse\b/gi, "Kabhi confuse mat hona"],
  [/\bCommon mistake\b/gi, "Aam galti"],
  [/\bCommon error\b/gi, "Aam galti"],
  [/\bWatch out for\b/gi, "Dhyan rakho:"],
  [/\bBe careful with\b/gi, "Savdhaani rakho:"],
  [/\bMake sure to\b/gi, "Pakka check karo ki"],
  [/\bCheck units and signs\b/gi, "Units aur signs zaroor check karo"],
  [/\bCheck sign conventions\b/gi, "Sign conventions zaroor check karo"],
  [/\bvalid only for\b/gi, "sirf inke liye valid hai"],
  [/\bvalid only when\b/gi, "sirf tab valid hai jab"],
  [/\bholds true when\b/gi, "sirf tab sahi hai jab"],
  [/\bholds only when\b/gi, "sirf tab lagta hai jab"],
  [/\bis defined as\b/gi, "ko define kiya jata hai as"],
  [/\bis given by\b/gi, "ka formula hai"],
  [/\bis equal to\b/gi, "ke barabar hota hai"],
  [/\bequals to\b/gi, "ke barabar"],
  [/\bdirectly proportional to\b/gi, "ke directly proportional hai"],
  [/\binversely proportional to\b/gi, "ke inversely proportional hai"],
  [/\bproportional to\b/gi, "ke proportional hai"],
  [/\bdepends only on\b/gi, "sirf is par depend karta hai"],
  [/\bdepends on\b/gi, "par depend karta hai"],
  [/\bindependent of\b/gi, "se independent hota hai"],
  [/\bin the absence of\b/gi, "ke bina"],
  [/\bin the presence of\b/gi, "ki presence mein"],
  [/\bat the same time\b/gi, "ek hi samay par"],
  [/\bin general\b/gi, "aam taur par"],
  [/\bfor example\b/gi, "jaise"],
  [/\bFor example\b/g, "Jaise"],
  [/\bIn JEE Advanced\b/gi, "JEE Advanced mein"],
  [/\bIn JEE Main\b/gi, "JEE Main mein"],
  [/\bStudents often forget\b/gi, "Students aksar bhool jate hain"],
  [/\bStudents often miss\b/gi, "Students aksar miss kar dete hain"],
  [/\bStudents often assume\b/gi, "Students aksar galat maan lete hain"],
  [/\bmost important\b/gi, "sabse zaroori"],
  [/\bWhich of the following\b/gi, "Inme se kaun sa"],
  [/\bWhat happens when\b/gi, "Kya hota hai jab"],
  [/\bWhat happens if\b/gi, "Kya hota hai agar"],
  [/\bWhy does\b/gi, "Kyon"],
  [/\bState the formula for\b/gi, "Iska formula batao:"],
  [/\bFind the value of\b/gi, "Value nikalo:"],
  [/\bVerify that\b/gi, "Check karo ki"],
  [/\bRemember:\b/gi, "Yaad rakho:"],
  [/\bException:\b/gi, "Exception (Apvaad):"],
  [/\bExam trap:\b/gi, "Exam trap (Savdhaani):"],
  [/\bTrap:\b/gi, "Trap (Savdhaani):"],
  [/\bKey idea:\b/gi, "Main idea:"],
  [/\bNote:\b/gi, "Dhyan do:"],
  [/\bShortcut:\b/gi, "Shortcut trick:"],
  [/\bBoundary check:\b/gi, "Boundary check (Seedha test):"],
  [/\bLimiting case:\b/gi, "Limiting case check:"],
  [/\bincreases with\b/gi, "ke saath badhta hai"],
  [/\bdecreases with\b/gi, "ke saath ghatta hai"],
  [/\bremains constant\b/gi, "constant rehta hai"],
  [/\bremains unchanged\b/gi, "same rehta hai"],
  [/\bzero at\b/gi, "zero hota hai at"],
  [/\bmaximum at\b/gi, "maximum hota hai at"],
  [/\bminimum at\b/gi, "minimum hota hai at"],
  [/\bbefore substituting\b/gi, "value put karne se pehle"],
  [/\bbefore solving\b/gi, "solve karne se pehle"],
  [/\bwhen comparing\b/gi, "compare karte waqt"],
  [/\bdoes not\b/gi, "nahi"],
  [/\bcannot\b/gi, "nahi ho sakta"],
  [/\bshould be\b/gi, "hona chahiye"],
  [/\bmust be\b/gi, "zaroor hona chahiye"],
  [/\binstead of\b/gi, "ke bajay"],
  [/\bbecause\b/gi, "kyunki"],
  [/\btherefore\b/gi, "isliye"],
  [/\bTherefore\b/g, "Isliye"],
  [/\bHowever,\b/g, "Lekin,"],
  [/\bwhereas\b/gi, "jabki"],
  [/\bwithout\b/gi, "bina"],
  [/\balways\b/gi, "hamesha"],
  [/\bnever\b/gi, "kabhi nahi"],
  [/\bwrong\b/gi, "galat"],
  [/\bcorrect\b/gi, "sahi"],
  [/\bexact\b/gi, "exact"],
  [/\bquestions\b/gi, "sawaal"],
  [/\bquestion\b/gi, "sawaal"],
  [/\bchapters\b/gi, "chapters"],
  [/\bformulas\b/gi, "formulas"],
  [/\bremember\b/gi, "yaad rakho"],
  [/\bforget\b/gi, "bhool jao"],
  [/\bcheck\b/gi, "check karo"],
  [/\busing\b/gi, "use karke"],
  [/\bwith\b/gi, "ke saath"],
  [/\bfrom\b/gi, "se"],
  [/\bbetween\b/gi, "ke beech"],
  [/\bduring\b/gi, "ke dauraan"],
  [/\bafter\b/gi, "ke baad"],
  [/\bbefore\b/gi, "se pehle"],
  [/\band\b/gi, "aur"],
  [/\bbut\b/gi, "lekin"],
  [/\bonly\b/gi, "sirf"],
];

/**
 * Converts English study text to crisp Hinglish while keeping inline math/symbols intact.
 */
export function toHinglish(text: string | undefined, enabled: boolean): string {
  if (!text) return "";
  if (!enabled) return text;
  // Already contains Devanagari? Leave as-is.
  if (/[\u0900-\u097F]/.test(text)) return text;

  let out = text;
  for (const [pattern, replacement] of PHRASE_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function langLabel(isHinglish: boolean, en: string, hinglish: string): string {
  return isHinglish ? hinglish : en;
}
