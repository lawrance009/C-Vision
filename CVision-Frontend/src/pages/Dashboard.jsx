import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { AiOutlineDelete, AiOutlinePlus } from "react-icons/ai";
import AppShell from "../components/app/AppShell";
import Modal from "../components/ui/Modal";
import VerdictIcon from "../components/ui/VerdictIcon";
import { CVDocument, PaperPreview } from "../components/cv/CVDocument";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { layoutFor } from "../lib/templates";
import { verdictOf } from "../lib/verdict";
import "./dashboard.css";

const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const say = (n) => NUM[n] ?? String(n);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** "You've checked 4 jobs. One is ready to send, two need sharpening, ..." */
function Summary({ checks }) {
  if (!checks.length)
    return <p className="desk-sum">Paste a job you want and see, line by line, where your CV answers it.</p>;
  const count = { apply: 0, sharpen: 0, learn: 0 };
  checks.forEach((c) => (count[verdictOf(c).key] += 1));
  const parts = [
    count.apply && { key: "apply", text: `${say(count.apply)} ${count.apply === 1 ? "is" : "are"} ready to send` },
    count.sharpen && { key: "sharpen", text: `${say(count.sharpen)} ${count.sharpen === 1 ? "needs" : "need"} sharpening` },
    count.learn && {
      key: "learn",
      text: `${say(count.learn)} ${count.learn === 1 ? "asks" : "ask"} for something your CV doesn't show yet`,
    },
  ].filter(Boolean);
  return (
    <p className="desk-sum">
      You've checked {say(checks.length)} {checks.length === 1 ? "job" : "jobs"}.{" "}
      {parts.map((p, i) => (
        <span key={p.key} className="sum-part" data-tone={p.key}>
          <VerdictIcon verdict={p.key} size="xs" />
          {i === 0 ? cap(p.text) : p.text}
          {i < parts.length - 2 ? ", " : i === parts.length - 2 ? ", and " : "."}
        </span>
      ))}
    </p>
  );
}

/** Every skill the checked jobs asked for, sized by how many asked. */
function useSkillMap(checks) {
  return useMemo(() => {
    const rank = { met: 2, partial: 1, missing: 0 };
    const map = new Map();
    (checks || []).forEach((c) => {
      const seen = new Set();
      (c.skills || []).forEach(({ skill, status }) => {
        if (!skill) return;
        const k = skill.trim().toLowerCase();
        if (seen.has(k)) return;
        seen.add(k);
        const cur = map.get(k) || { skill: skill.trim(), jobs: 0, status };
        cur.jobs += 1;
        if (rank[status] > rank[cur.status]) cur.status = status;
        map.set(k, cur);
      });
    });
    const list = [...map.values()].sort((a, b) => b.jobs - a.jobs || a.skill.localeCompare(b.skill));
    const max = Math.max(1, ...list.map((s) => s.jobs));
    return { list: list.slice(0, 28), max };
  }, [checks]);
}

const STATUS_WORD = { met: "your CV shows it", partial: "your CV partly shows it", missing: "not in your CV yet" };
const SAMPLE = [
  ["React", 3, "met"],
  ["Kubernetes", 3, "missing"],
  ["TypeScript", 2, "met"],
  ["Accessibility", 1, "met"],
  ["GraphQL", 2, "missing"],
  ["Testing", 1, "partial"],
  ["REST APIs", 2, "met"],
];

function SkillField({ checks }) {
  const reduce = useReducedMotion();
  const { list, max } = useSkillMap(checks);
  const total = checks.length;
  const sample = list.length === 0;
  const words = sample ? SAMPLE.map(([skill, jobs, status]) => ({ skill, jobs, status })) : list;
  const top = sample ? null : list.find((s) => s.status === "missing");
  // 0 for the rarest skill, 1 for the most asked; CSS turns it into a size that fits the screen.
  const weight = (jobs) => {
    const m = sample ? 3 : max;
    return m === 1 ? 0.4 : (jobs - 1) / (m - 1);
  };

  return (
    <section className="field" aria-labelledby="field-title">
      <h3 className="desk-h" id="field-title">
        What jobs keep asking for
      </h3>
      <p className="field-lead">
        {sample
          ? "After your first check, the skills jobs ask for gather here. The more jobs ask, the bigger the word."
          : top
            ? `${top.skill} is missing from ${say(top.jobs)} of the ${say(total)} ${total === 1 ? "job" : "jobs"} you checked. Learning it would open the most doors.`
            : "Every skill these jobs asked for is in your CV. Keep going."}
      </p>
      <ul className="field-words" data-sample={sample} aria-hidden={sample || undefined}>
        {words.map((w, i) => (
          <motion.li
            key={w.skill}
            className="word"
            data-status={w.status}
            style={{ "--w": weight(w.jobs) }}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 + i * 0.035, duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
            title={sample ? undefined : `Asked by ${say(w.jobs)} ${w.jobs === 1 ? "job" : "jobs"}, ${STATUS_WORD[w.status]}`}
          >
            {w.skill}
            {!sample && (
              <span className="sr-only">
                , asked by {w.jobs} {w.jobs === 1 ? "job" : "jobs"}, {STATUS_WORD[w.status]}
              </span>
            )}
          </motion.li>
        ))}
      </ul>
      <p className="field-key">
        <span className="key-solid">Solid</span> your CV shows it. <span className="key-hollow">Outlined</span> it
        doesn't yet.
      </p>
    </section>
  );
}

function Slips({ checks }) {
  return (
    <section className="slips-wrap" aria-labelledby="slips-title">
      <div className="desk-row">
        <h3 className="desk-h" id="slips-title">
          Your checks
        </h3>
        {checks?.length > 0 && (
          <Link to="/analyze" className="btn btn-ghost btn-sm">
            New check
          </Link>
        )}
      </div>
      {checks === null ? (
        <ul className="slips" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="slip slip-ghost">
              <span className="skeleton" style={{ width: "60%" }} />
              <span className="skeleton" style={{ width: "35%", height: 10 }} />
            </li>
          ))}
        </ul>
      ) : checks.length === 0 ? (
        <p className="slips-empty">Your checks will be filed here, each with its answer.</p>
      ) : (
        <ul className="slips">
          {checks.slice(0, 6).map((c) => {
            const v = verdictOf(c);
            const shown = c.requirements_total
              ? `${c.requirements_met} of ${c.requirements_total} shown`
              : `Score ${Math.round(c.fit_score)}`;
            return (
              <li key={c.analysis_id}>
                <Link to={`/analyze?analysis=${c.analysis_id}`} className="slip" data-tone={v.key}>
                  <VerdictIcon verdict={v.key} size="sm" />
                  <span className="slip-main">
                    <span className="slip-title">{c.job_title || "Job check"}</span>
                    <span className="slip-meta">
                      {c.company ? `${c.company}, ` : ""}
                      {formatDate(c.created_at)}
                    </span>
                  </span>
                  <span className="slip-side">
                    <span className="slip-verdict">{v.short}</span>
                    <span className="slip-shown">{shown}</span>
                  </span>
                  {c.gaps?.length > 0 && (
                    <span className="slip-gaps">
                      Missing {c.gaps.slice(0, 3).join(", ")}
                      {c.gaps.length > 3 ? ` and ${c.gaps.length - 3} more` : ""}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Pages({ cvs, layouts, onDelete }) {
  return (
    <section className="pages-wrap" aria-labelledby="pages-title">
      <div className="desk-row">
        <h3 className="desk-h" id="pages-title">
          Your CVs
        </h3>
      </div>
      <ul className="pages">
        {(cvs || []).map((cv) => (
          <li key={cv.cv_id} className="page">
            <Link to={`/build/${cv.template_id}?cvId=${cv.cv_id}`} className="page-link">
              <PaperPreview className="page-paper">
                <CVDocument cv={cv.cv_data} layout={layouts[cv.template_id] || "modern"} />
              </PaperPreview>
              <span className="page-name">{cv.cv_name}</span>
              <span className="page-meta">Edited {formatDate(cv.updated_at)}</span>
            </Link>
            <button type="button" className="page-del" onClick={() => onDelete(cv)} aria-label={`Delete ${cv.cv_name}`}>
              <AiOutlineDelete />
            </button>
          </li>
        ))}
        <li className="page">
          <Link to="/templates" className="page-link">
            <span className="page-paper page-new">
              <AiOutlinePlus aria-hidden="true" />
              <span>New CV</span>
            </span>
            <span className="page-name">Start from a template</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}

export default function Dashboard() {
  const { user, token, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [cvs, setCvs] = useState(null);
  const [checks, setChecks] = useState(null);
  const [layouts, setLayouts] = useState({});
  const [jobText, setJobText] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    const onErr = (err) => {
      if (err.status === 401) {
        logout();
        navigate("/login", { replace: true });
      } else toast.error(err.message);
      return [];
    };
    const [c, h, t] = await Promise.all([
      api("/api/cv/", { token }).catch(onErr),
      api("/api/analysis/history", { token }).catch(onErr),
      api("/api/templates/", { token }).catch(() => []),
    ]);
    setCvs(c);
    setChecks(h);
    setLayouts(Object.fromEntries((t || []).map((x) => [x.template_id || x.id, layoutFor(x.category || x.name)])));
  }, [token, toast, logout, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api(`/api/cv/${toDelete.cv_id}`, { method: "DELETE", token });
      setCvs((list) => list.filter((c) => c.cv_id !== toDelete.cv_id));
      toast.success(`Deleted "${toDelete.cv_name}"`);
      setToDelete(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const startCheck = (e) => {
    e.preventDefault();
    navigate("/analyze", { state: { jobText } });
  };

  const firstName = (user?.full_name || "").split(" ")[0];

  return (
    <AppShell title="Overview">
      <div className="desk">
        <header className="desk-top">
          <p className="desk-hi">
            {greeting()}
            {firstName ? `, ${firstName}` : ""}.
          </p>
          {checks === null ? (
            <p className="desk-sum">
              <span className="skeleton" style={{ width: "70%", height: 28 }} />
            </p>
          ) : (
            <Summary checks={checks} />
          )}
          <form className="desk-paste" onSubmit={startCheck}>
            <label htmlFor="desk-job" className="sr-only">
              Job description
            </label>
            <textarea
              id="desk-job"
              rows={2}
              placeholder="Paste the next job you want…"
              value={jobText}
              onChange={(e) => setJobText(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              Check my CV
            </button>
          </form>
        </header>

        <div className="desk-grid">
          <SkillField checks={checks || []} />
          <Slips checks={checks} />
        </div>

        <Pages cvs={cvs} layouts={layouts} onDelete={setToDelete} />
      </div>

      <Modal
        open={!!toDelete}
        onClose={() => !deleting && setToDelete(null)}
        title="Delete this CV?"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setToDelete(null)} disabled={deleting}>
              Keep it
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
              {deleting ? <span className="spinner" aria-label="Deleting" /> : "Delete CV"}
            </button>
          </>
        }
      >
        <p>"{toDelete?.cv_name}" will be permanently deleted. This can't be undone.</p>
      </Modal>
    </AppShell>
  );
}
