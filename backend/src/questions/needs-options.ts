/**
 * Wordings that say nothing without the options: they ask to compare them, or
 * to find the false one. When in doubt, the options are shown.
 */
const COMPARES_OPTIONS = [
  /\bsiguientes\b/i,
  /cu[aá]l(es)? de\b/i,
  /\bde (estas|estos|ellas|ellos)\b/i,
  /afirmaci[oó]n|aseveraci[oó]n/i,
  /\b(in)?correct[ao]s?\b/i,
  /\b(fals[ao]|cierta|verdadera)\b/i,
  /err[oó]nea/i,
  /\b(señale|marque|seleccione)\b/i,
  /\bexcepto\b/i,
  /\b(una|algun[ao]s?) de l[ao]s\b/i,
  // A sentence to complete that could end in any way.
  /\b(que|ello|tanto|son|si|encuentran|diferente)\s*:\s*$/i,
  // In capitals, as exams write it to warn.
  /\bNO\b/,
];

/** Whether a question cannot be answered from memory, before its options. */
export const needsOptions = (statement: string): boolean =>
  COMPARES_OPTIONS.some((pattern) => pattern.test(statement));
