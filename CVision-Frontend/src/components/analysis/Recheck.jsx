import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AiOutlineReload } from "react-icons/ai";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../ui/Toast";
import { api } from "../../lib/api";
import { VERDICTS } from "../../lib/verdict";
import "./analysis.css";

const WORD = { met: "shown", partial: "partly shown", missing: "missing" };

/** What moved since the previous check of this job. */
export function ProgressNote({ progress }) {
  if (!progress) return null;
  const { improved = [], worse = [], still_missing: still = [] } = progress;
  const before = VERDICTS[progress.verdict_before];
  return (
    <section className="pn" aria-labelledby="pn-title">
      <h3 className="pn-title" id="pn-title">
        Since your last check
      </h3>
      <p className="pn-score">
        Score {Math.round(progress.score_before ?? 0)} to {Math.round(progress.score_after ?? 0)}
        {before ? `. Last time: ${before.title.toLowerCase()}.` : "."}
      </p>
      <ul className="pn-list">
        {improved.map((m) => (
          <li key={m.skill} data-dir="up">
            {m.skill} went from {WORD[m.from]} to {WORD[m.to]}.
          </li>
        ))}
        {worse.map((m) => (
          <li key={m.skill} data-dir="down">
            {m.skill} went from {WORD[m.from]} to {WORD[m.to]}. Check that the line is still in your CV.
          </li>
        ))}
        {improved.length === 0 && worse.length === 0 && <li>Nothing changed in the checklist.</li>}
        {still.length > 0 && <li>Still missing: {still.join(", ")}.</li>}
      </ul>
    </section>
  );
}

/** Banner on an old check that has been re-checked. */
export function SupersededNote({ id }) {
  if (!id) return null;
  return (
    <p className="notice pn-old">
      There's a newer check for this job. <Link to={`/analyze?analysis=${id}`}>Open the latest check</Link>
    </p>
  );
}

/** Re-run this job against the current base CV. */
export default function RecheckButton({ analysisId, className = "btn btn-ghost" }) {
  const { token } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const data = await api(`/api/analysis/${analysisId}/recheck`, { method: "POST", body: {}, token, timeout: 120000 });
      navigate(`/analyze?analysis=${data.analysis_id}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={className} onClick={run} disabled={busy}>
      {busy ? <span className="spinner" aria-label="Re-checking" /> : <AiOutlineReload aria-hidden="true" />} Re-check with my
      base CV
    </button>
  );
}
