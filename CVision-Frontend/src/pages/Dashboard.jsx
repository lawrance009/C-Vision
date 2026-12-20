import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AiFillCheckCircle,
  AiOutlineArrowRight,
  AiOutlineCopy,
  AiOutlineDelete,
  AiOutlineDownload,
  AiOutlineEdit,
  AiOutlineEllipsis,
  AiOutlineFileSearch,
  AiOutlinePlus,
  AiOutlineUpload,
} from "react-icons/ai";
import AppShell from "../components/app/AppShell";
import JobsTable from "../components/app/JobsTable";
import Modal from "../components/ui/Modal";
import VerdictIcon from "../components/ui/VerdictIcon";
import { CVDocument, PaperPreview } from "../components/cv/CVDocument";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { layoutKey } from "../lib/templates";
import { downloadCvPdf } from "../lib/cvPdf";
import "./dashboard.css";

const STEP_ICON = { apply: "apply", sharpen: "sharpen", learn: "learn" };

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** What to do now: at most three actions, chosen by the backend's rules. */
function NextSteps({ steps, onApplied, busy }) {
  const [first, ...rest] = steps;
  return (
    <section className="next" aria-labelledby="next-title">
      <h3 className="sr-only" id="next-title">
        Next step
      </h3>
      <div className="next-lead">
        {STEP_ICON[first.kind] ? (
          <VerdictIcon verdict={STEP_ICON[first.kind]} size="lg" />
        ) : (
          <span className="next-icon">
            <AiOutlineFileSearch aria-hidden="true" />
          </span>
        )}
        <div className="next-copy">
          <p className="next-label">Next step</p>
          <p className="next-text">{first.text}</p>
        </div>
        <div className="next-actions">
          {first.kind === "apply" ? (
            <>
              <Link to={`/analyze?analysis=${first.analysis_id}`} className="btn btn-secondary">
                Open check
              </Link>
              <button type="button" className="btn btn-primary" onClick={() => onApplied(first)} disabled={busy}>
                {first.action}
              </button>
            </>
          ) : first.kind === "check" ? (
            <Link to="/analyze" className="btn btn-primary">
              {first.action}
            </Link>
          ) : (
            <Link to={`/analyze?analysis=${first.analysis_id}`} className="btn btn-primary">
              {first.action}
            </Link>
          )}
        </div>
      </div>
      {rest.length > 0 && (
        <ul className="next-more">
          {rest.map((s) => (
            <li key={s.kind}>
              <Link to={`/analyze?analysis=${s.analysis_id}`} className="next-row">
                <VerdictIcon verdict={STEP_ICON[s.kind]} size="sm" />
                <span className="next-row-text">{s.text}</span>
                <span className="next-row-go">
                  {s.action} <AiOutlineArrowRight aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** First visit: three steps, each ticked when done. */
function GetStarted({ hasCv }) {
  const steps = [
    { done: hasCv, title: "Add your CV", body: "Upload a PDF or Word file once. It becomes your base CV." },
    { done: false, title: "Paste a job you want", body: "The whole listing: duties, requirements, nice-to-haves." },
    { done: false, title: "Read your answer", body: "Each requirement, with the line from your CV that proves it." },
  ];
  return (
    <section className="first" aria-labelledby="start-title">
      <div className="first-head">
        <h3 className="first-title" id="start-title">
          Your first check takes about a minute
        </h3>
        <Link to="/analyze" className="btn btn-primary">
          Check a job
        </Link>
      </div>
      <ol className="first-steps">
        {steps.map((s, i) => (
          <li key={s.title} className="first-step" data-done={s.done}>
            <span className="first-mark" aria-hidden="true">
              {s.done ? <AiFillCheckCircle /> : i + 1}
            </span>
            <div>
              <p className="first-step-title">
                {s.title}
                {s.done && <span className="sr-only"> (done)</span>}
              </p>
              <p className="first-step-body">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function BaseCv({ resume }) {
  return (
    <section className="ov-card" aria-labelledby="base-title">
      <h3 className="ov-card-title" id="base-title">
        Your base CV
      </h3>
      {resume ? (
        <div className="base">
          <PaperPreview className="base-paper">
            <div className="plain-page">{resume.preview}</div>
          </PaperPreview>
          <div className="base-info">
            <p className="base-name">{resume.file_name}</p>
            <p className="base-meta">
              Used in {resume.checks} {resume.checks === 1 ? "check" : "checks"}
              {resume.created_at ? `. Added ${formatDate(resume.created_at)}` : ""}
            </p>
            <Link to="/analyze" className="btn btn-secondary btn-sm">
              <AiOutlineUpload aria-hidden="true" /> Check with a new file
            </Link>
          </div>
        </div>
      ) : (
        <p className="ov-card-empty">Upload your CV in your first check. Every check after that uses it.</p>
      )}
    </section>
  );
}

function SkillsToLearn({ skills }) {
  return (
    <section className="ov-card" aria-labelledby="learn-title">
      <h3 className="ov-card-title" id="learn-title">
        Skills to learn
      </h3>
      {skills.length ? (
        <ol className="learn">
          {skills.map((s) => (
            <li key={s.skill}>
              <Link to={`/analyze?analysis=${s.analysis_id}`} className="learn-row">
                <span className="learn-skill">{s.skill}</span>
                <span className="learn-count">
                  asked by {s.jobs} of {s.of} {s.of === 1 ? "job" : "jobs"}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="ov-card-empty">
          Must-haves your CV doesn't show yet will be listed here, the most asked first.
        </p>
      )}
    </section>
  );
}

/** The ⋯ menu on a saved CV card. */
function CvMenu({ cv, onRename, onDuplicate, onDownload, onDelete }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrap.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (fn) => () => {
    setOpen(false);
    fn(cv);
  };

  return (
    <div className="page-menu" ref={wrap} data-open={open}>
      <button
        ref={button}
        type="button"
        className="page-menu-btn"
        aria-label={`Options for ${cv.cv_name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <AiOutlineEllipsis />
      </button>
      {open && (
        <div className="page-menu-list" role="menu">
          <button type="button" role="menuitem" onClick={pick(onRename)}>
            <AiOutlineEdit aria-hidden="true" /> Rename
          </button>
          <button type="button" role="menuitem" onClick={pick(onDuplicate)}>
            <AiOutlineCopy aria-hidden="true" /> Duplicate
          </button>
          <button type="button" role="menuitem" onClick={pick(onDownload)}>
            <AiOutlineDownload aria-hidden="true" /> Download PDF
          </button>
          <button type="button" role="menuitem" className="is-danger" onClick={pick(onDelete)}>
            <AiOutlineDelete aria-hidden="true" /> Delete
          </button>
        </div>
      )}
    </div>
  );
}

function SavedCvs({ cvs, busyId, ...actions }) {
  return (
    <section aria-labelledby="saved-title">
      <div className="ov-sec">
        <h3 className="ov-sec-title" id="saved-title">
          Saved CVs
        </h3>
      </div>
      <ul className="pages">
        {cvs.map((cv) => (
          <li key={cv.cv_id} className="page" aria-busy={busyId === cv.cv_id || undefined}>
            <Link to={`/build/${layoutKey(cv.layout)}?cvId=${cv.cv_id}`} className="page-link">
              <PaperPreview className="page-paper">
                <CVDocument cv={cv.cv_data} layout={layoutKey(cv.layout)} />
              </PaperPreview>
              <span className="page-name">{cv.cv_name}</span>
              <span className="page-meta">Edited {formatDate(cv.updated_at)}</span>
            </Link>
            <CvMenu cv={cv} {...actions} />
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
  const [data, setData] = useState(null);
  const [cvs, setCvs] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [toRename, setToRename] = useState(null);
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const onErr = useCallback(
    (err) => {
      if (err.status === 401) {
        logout();
        navigate("/login", { replace: true });
      } else toast.error(err.message);
    },
    [logout, navigate, toast]
  );

  const loadOverview = useCallback(
    () =>
      api("/api/analysis/overview", { token })
        .then(setData)
        .catch((err) => {
          onErr(err);
          setData({ checks: [], next_steps: [], skills_to_learn: [], base_resume: null });
        }),
    [token, onErr]
  );

  useEffect(() => {
    loadOverview();
    api("/api/cv/", { token })
      .then(setCvs)
      .catch(onErr);
  }, [token, loadOverview, onErr]);

  const setStage = async (check, stage) => {
    setBusy(true);
    try {
      await api(`/api/analysis/${check.analysis_id}/stage`, { method: "PATCH", body: { stage }, token });
      await loadOverview();
    } catch (err) {
      onErr(err);
    } finally {
      setBusy(false);
    }
  };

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

  const startRename = (cv) => {
    setNewName(cv.cv_name);
    setToRename(cv);
  };

  const confirmRename = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name || name === toRename.cv_name) {
      setToRename(null);
      return;
    }
    setRenaming(true);
    try {
      const updated = await api(`/api/cv/${toRename.cv_id}`, { method: "PATCH", body: { cv_name: name }, token });
      setCvs((list) => list.map((c) => (c.cv_id === updated.cv_id ? updated : c)));
      setToRename(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRenaming(false);
    }
  };

  const duplicate = async (cv) => {
    setBusyId(cv.cv_id);
    try {
      const copy = await api(`/api/cv/${cv.cv_id}/duplicate`, { method: "POST", token });
      setCvs((list) => [copy, ...list]);
      toast.success(`Made "${copy.cv_name}"`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const download = async (cv) => {
    setBusyId(cv.cv_id);
    try {
      await downloadCvPdf({ cv: cv.cv_data, layout: layoutKey(cv.layout), name: cv.cv_name, token });
    } catch (err) {
      toast.error(`Couldn't create the PDF: ${err.message}`);
    } finally {
      setBusyId(null);
    }
  };

  const firstName = (user?.full_name || "").split(" ")[0];
  const checks = data?.checks || [];

  return (
    <AppShell
      title="Overview"
      actions={
        <Link to="/analyze" className="btn btn-primary btn-sm">
          <AiOutlinePlus aria-hidden="true" /> Check a job
        </Link>
      }
    >
      <div className="ov">
        <h2 className="ov-hi">
          {greeting()}
          {firstName ? `, ${firstName}` : ""}
        </h2>

        {data === null ? (
          <div className="next next-loading" aria-hidden="true">
            <span className="skeleton" style={{ width: "55%", height: 22 }} />
            <span className="skeleton" style={{ width: "35%", height: 14 }} />
          </div>
        ) : data.next_steps.length ? (
          <NextSteps steps={data.next_steps} onApplied={(s) => setStage(s, "applied")} busy={busy} />
        ) : (
          <GetStarted hasCv={!!data.base_resume} />
        )}

        {checks.length > 0 && (
          <section aria-labelledby="jobs-title">
            <div className="ov-sec">
              <h3 className="ov-sec-title" id="jobs-title">
                Your jobs
              </h3>
              {checks.length > 6 && (
                <Link to="/jobs" className="btn btn-ghost btn-sm">
                  See all {checks.length}
                </Link>
              )}
            </div>
            <JobsTable checks={checks} onStage={setStage} limit={6} />
          </section>
        )}

        {data !== null && (
          <div className="ov-pair">
            <BaseCv resume={data.base_resume} />
            <SkillsToLearn skills={data.skills_to_learn} />
          </div>
        )}

        <SavedCvs
          cvs={cvs}
          busyId={busyId}
          onRename={startRename}
          onDuplicate={duplicate}
          onDownload={download}
          onDelete={setToDelete}
        />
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

      <Modal
        open={!!toRename}
        onClose={() => !renaming && setToRename(null)}
        title="Rename CV"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setToRename(null)} disabled={renaming}>
              Cancel
            </button>
            <button type="submit" form="rename-form" className="btn btn-primary" disabled={renaming || !newName.trim()}>
              {renaming ? <span className="spinner" aria-label="Saving" /> : "Save name"}
            </button>
          </>
        }
      >
        <form id="rename-form" onSubmit={confirmRename} className="field">
          <label className="field-label" htmlFor="rename-input">
            Name
          </label>
          <input
            id="rename-input"
            className="input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={120}
            autoFocus
          />
          <p className="field-hint">Only you see this name. It&apos;s also the PDF&apos;s file name.</p>
        </form>
      </Modal>
    </AppShell>
  );
}
