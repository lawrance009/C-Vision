/**
 * Turn a fit score into one of the three answers CVision gives.
 * Thresholds live here, in one place. In Sprint 3 the verdict will come from the
 * requirement checklist instead of a single score.
 */
export function verdictFor(score) {
  const s = Number(score) || 0;
  if (s >= 80)
    return {
      key: "apply",
      tone: "met",
      short: "Strong match",
      title: "Strong match",
      advice: "Your CV already shows evidence for most of what this job asks for. Apply.",
    };
  if (s >= 55)
    return {
      key: "sharpen",
      tone: "partial",
      short: "Can optimize",
      title: "You can optimize",
      advice: "The fit is there, but parts of it are buried or missing. Sharpen your CV for this job before you apply.",
    };
  return {
    key: "learn",
    tone: "missing",
    short: "Not yet",
    title: "Not qualified yet",
    advice: "Key requirements aren't covered by your CV. Look at the gaps below and decide what to learn first.",
  };
}
