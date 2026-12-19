/**
 * The three answers CVision gives. Since Sprint 3 the backend decides the
 * verdict from the requirement checklist (app/services/matching.py); the
 * score fallback is only for checks saved before that.
 */
export const VERDICTS = {
  apply: {
    key: "apply",
    tone: "met",
    short: "Strong match",
    title: "Strong match",
    advice: "Your CV shows evidence for every must-have in this job. Apply.",
  },
  sharpen: {
    key: "sharpen",
    tone: "partial",
    short: "Can optimize",
    title: "You can optimize",
    advice: "The must-haves are there, but some are only partly shown. Sharpen your CV for this job before you apply.",
  },
  learn: {
    key: "learn",
    tone: "missing",
    short: "Not yet",
    title: "Not qualified yet",
    advice: "At least one must-have isn't in your CV. Look at the gaps below and decide what to learn first.",
  },
};

export function verdictFor(score) {
  const s = Number(score) || 0;
  if (s >= 80) return VERDICTS.apply;
  if (s >= 55) return VERDICTS.sharpen;
  return VERDICTS.learn;
}

/** Verdict for a saved check: the backend's answer when it has one. */
export function verdictOf(check) {
  return VERDICTS[check?.verdict] || verdictFor(check?.fit_score);
}
