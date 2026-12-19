import { useEffect, useState } from "react";
import { AiOutlineSafety, AiOutlineSwapRight } from "react-icons/ai";
import { useAuth } from "../../context/AuthContext";
import { api } from "../../lib/api";
import "./analysis.css";

/** In the builder: what the optimizer changed for this job, and what the honesty check removed. */
export default function ChangesPanel({ cvId }) {
  const { token } = useAuth();
  const [report, setReport] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!cvId) return;
    api(`/api/analysis/optimization/${cvId}`, { token })
      .then(setReport)
      .catch(() => setReport(null));
  }, [cvId, token]);

  if (!report) return null;
  const sentences = report.removed_sentences || [];
  const removed = [
    ...new Set([...(report.removed_skills || []), ...sentences.filter((r) => r.reason !== "inflated").map((r) => r.skill)]),
  ];
  const overstated = sentences.filter((r) => r.reason === "inflated");
  const changes = report.changes || [];

  return (
    <section className="cp" aria-labelledby="cp-title">
      <button type="button" className="cp-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span id="cp-title">What changed for this job</span>
        <span className="cp-count">{changes.length} {changes.length === 1 ? "change" : "changes"}</span>
      </button>
      {open && (
        <div className="cp-body">
          {changes.length === 0 && <p className="cp-empty">Sections were reordered; no wording changed.</p>}
          <ol className="cp-list">
            {changes.map((c, i) => (
              <li key={i} className="cp-item">
                <p className="cp-section">{c.section}</p>
                {c.before && <p className="cp-before">{c.before}</p>}
                <p className="cp-after">
                  {c.before && <AiOutlineSwapRight className="cp-arrow" aria-label="became" />}
                  {c.after}
                </p>
                <p className="cp-reason">{c.reason}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
      {overstated.length > 0 && (
        <div className="cp-guard">
          <AiOutlineSafety aria-hidden="true" />
          <div>
            <p>The honesty check removed {overstated.length === 1 ? "a sentence" : "sentences"} that overstated your CV:</p>
            <ul className="cp-overstated">
              {overstated.map((r, i) => (
                <li key={i}>{r.text}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {removed.length > 0 && (
        <p className="cp-guard">
          <AiOutlineSafety aria-hidden="true" />
          <span>
            The honesty check removed {removed.join(", ")}: {removed.length === 1 ? "it isn't" : "they aren't"} in your
            original CV.
          </span>
        </p>
      )}
    </section>
  );
}
