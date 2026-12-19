import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import VerdictIcon from "../ui/VerdictIcon";
import { verdictOf } from "../../lib/verdict";
import "./jobs.css";

const STAGES = [
  ["checked", "Checked"],
  ["cv_ready", "CV ready"],
  ["applied", "Applied"],
  ["interview", "Interview"],
  ["offer", "Offer"],
  ["closed", "Closed"],
];

const FILTERS = [
  ["all", "All"],
  ["apply", "Ready"],
  ["sharpen", "Sharpen"],
  ["learn", "Learn"],
];

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function proof(c) {
  if (c.musts_total) return `${c.musts_met} of ${c.musts_total}`;
  if (c.requirements_total) return `${c.requirements_met} of ${c.requirements_total}`;
  return `Score ${Math.round(c.fit_score)}`;
}

/** The user's jobs as a table (cards on phones), with answer filters and a stage menu. */
export default function JobsTable({ checks, onStage, limit, caption = "Your jobs" }) {
  const [filter, setFilter] = useState("all");
  const counts = useMemo(() => {
    const n = { all: checks.length, apply: 0, sharpen: 0, learn: 0 };
    checks.forEach((c) => (n[verdictOf(c).key] += 1));
    return n;
  }, [checks]);
  const shown = checks.filter((c) => filter === "all" || verdictOf(c).key === filter);
  const rows = limit ? shown.slice(0, limit) : shown;

  return (
    <div className="jobs">
      <div className="jobs-filters" role="group" aria-label="Filter jobs by answer">
        {FILTERS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="chip"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            disabled={key !== "all" && counts[key] === 0}
          >
            {label} <span className="chip-n">{counts[key]}</span>
          </button>
        ))}
      </div>

      <table className="jobs-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Role</th>
            <th scope="col">Answer</th>
            <th scope="col">Must-haves shown</th>
            <th scope="col">Stage</th>
            <th scope="col" className="jobs-date">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => {
            const v = verdictOf(c);
            return (
              <tr key={c.analysis_id} data-stage={c.stage}>
                <td className="jobs-role">
                  <Link to={`/analyze?analysis=${c.analysis_id}`} className="jobs-link">
                    {c.job_title || "Job check"}
                  </Link>
                  <span className="jobs-sub">
                    {c.company || c.resume_file_name || ""}
                    {v.key === "learn" && c.gaps?.length > 0 && (
                      <span className="jobs-gaps">
                        {c.company ? ". " : ""}Missing {c.gaps.slice(0, 2).join(", ")}
                        {c.gaps.length > 2 ? ` and ${c.gaps.length - 2} more` : ""}
                      </span>
                    )}
                  </span>
                </td>
                <td className="jobs-answer" data-tone={v.key}>
                  <VerdictIcon verdict={v.key} size="sm" />
                  <span>{v.short}</span>
                </td>
                <td className="jobs-proof">
                  <span className="jobs-proof-n">{proof(c)}</span>
                  <span className="jobs-proof-label"> must-haves shown</span>
                </td>
                <td className="jobs-stage">
                  <label className="sr-only" htmlFor={`stage-${c.analysis_id}`}>
                    Stage for {c.job_title || "this job"}
                  </label>
                  <select
                    id={`stage-${c.analysis_id}`}
                    className="stage-select"
                    value={c.stage || "checked"}
                    onChange={(e) => onStage(c, e.target.value)}
                  >
                    {STAGES.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="jobs-date">{formatDate(c.updated_at || c.created_at)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
