import { useState } from "react";
import { VERDICTS } from "../../lib/verdict";
import VerdictIcon from "../ui/VerdictIcon";

/**
 * Explainable AI on the results page (docs/decisions/0011-explainable-results.md).
 * Everything here is drawn from `result.explanation`, which the backend builds from the
 * same weights and rules that made the decision, so it can't disagree with the decision.
 */

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Skill names, highlighted like a reviewer's marker, joined as "A, B and C". */
function Marked({ skills, tone }) {
  return skills.map((k, i) => (
    <span key={k}>
      {i > 0 && (i === skills.length - 1 ? " and " : ", ")}
      <mark className="xai-hl" data-tone={tone}>
        {k}
      </mark>
    </span>
  ));
}

/**
 * The rule that decided the verdict, as one sentence that continues the verdict title.
 * It replaces the generic advice line: the specific reason says more.
 */
export function VerdictWhy({ explanation }) {
  if (!explanation) return null;
  const { rule, bar } = explanation;
  const many = rule.skills.length > 1;
  let text;
  if (rule.id === "must_missing") {
    text = (
      <>
        Because <Marked skills={rule.skills} tone="missing" /> {many ? "aren't" : "isn't"} in your CV, and any missing
        must-have means &ldquo;not yet&rdquo;, whatever the score.
      </>
    );
  } else if (rule.id === "must_partial") {
    text = (
      <>
        Because <Marked skills={rule.skills} tone="partial" /> {many ? "are" : "is"} only partly shown. A strong match
        needs every must-have fully shown.
      </>
    );
  } else if (rule.id === "below_bar") {
    text = (
      <>
        Every must-have is shown, but the score is {rule.score}, under the {bar} a strong match needs. Showing more of the
        nice-to-haves raises it.
      </>
    );
  } else {
    text = <>Every must-have is fully shown, and the score is at least {bar}.</>;
  }
  return <p className="xai-why">{text}</p>;
}

/** The score as a ledger: each requirement's points, then the total under a double rule. */
export function ScoreMath({ explanation, requirements }) {
  const [open, setOpen] = useState(false);
  if (!explanation) return null;
  const { points, earned, possible, score, weights, credit } = explanation;
  return (
    <section className="xai-math">
      <button type="button" className="disclosure" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide the score math" : `How the ${score} adds up`}
      </button>
      <div className="collapse" data-open={open}>
        <div>
          <div className="xai-ledger">
            <p className="xai-rules">
              Must-haves are worth {fmt(weights.must)} points, nice-to-haves {fmt(weights.nice)}. Fully shown earns them
              all, partly shown {fmt(credit.partial * 100)}%.
            </p>
            <ul className="xai-lines">
              {requirements.map((r, i) => (
                <li key={i} className="xai-line" data-status={r.status}>
                  <span className="xai-line-name">
                    {r.requirement}
                    <span className="xai-line-type">{r.importance === "must" ? "must-have" : "nice to have"}</span>
                  </span>
                  <span className="xai-leader" aria-hidden="true" />
                  <span className="xai-line-pts">
                    {fmt(points[i].earned)}
                    <span className="xai-of"> of {fmt(points[i].possible)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="xai-total">
              <span>
                {fmt(earned)} of {fmt(possible)} points, as a score out of 100
              </span>
              <strong className="xai-total-num">{score}</strong>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Counterfactuals: the fewest changes that would move the verdict, and the score each gives. */
export function WhatIf({ explanation }) {
  if (!explanation?.paths?.length) return null;
  return (
    <section className="r-block" aria-labelledby="whatif-title">
      <h3 className="r-title" id="whatif-title">
        What would change the verdict
      </h3>
      <ul className="xai-route">
        {explanation.paths.map((p) => {
          const v = VERDICTS[p.verdict];
          return (
            <li key={p.verdict} className="xai-stop">
              <VerdictIcon verdict={p.verdict} />
              <div className="xai-stop-body">
                <p className="xai-stop-name">{v.title}</p>
                <ul className="xai-steps">
                  {p.steps.map((s, i) => (
                    <li key={i}>
                      Show {s.requirement} {s.to === "met" ? "fully" : "at least partly"}{" "}
                      <span className="xai-gain">+{s.gain}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="xai-stop-score" aria-label={`Score would go from ${explanation.score} to ${p.score}`}>
                <span className="xai-from">{explanation.score}</span>
                <span className="xai-arrow" aria-hidden="true">
                  &rarr;
                </span>
                <span className="xai-to" data-tone={v.tone}>
                  {p.score}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
      <p className="r-note">
        Only change what&apos;s true. If you don&apos;t have a skill yet, learn it first, then re-check this job.
      </p>
    </section>
  );
}

/** Who decided what: the AI read and quoted; CVision's rules decided. */
export function Provenance({ aiModel, rulesVersion }) {
  if (!rulesVersion) return null;
  return (
    <p className="xai-prov">
      <strong>How this was decided.</strong> The AI{aiModel ? ` (${aiModel})` : ""} listed the job&apos;s requirements and
      quoted your CV. CVision&apos;s rules (version {rulesVersion}) checked every quote, calculated the score and chose the
      verdict. The same CV and job always get the same answer.
    </p>
  );
}
