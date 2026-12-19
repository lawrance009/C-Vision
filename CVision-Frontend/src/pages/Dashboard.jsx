import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import Modal from "../components/ui/Modal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { verdictFor } from "../lib/verdict";

function formatDate(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function RowSkeleton() {
  return (
    <li className="row" aria-hidden="true">
      <div className="row-main">
        <span className="skeleton" style={{ width: "40%" }} />
        <span className="skeleton" style={{ width: "22%", marginTop: 8, height: 10 }} />
      </div>
    </li>
  );
}

export default function Dashboard() {
  const { user, token, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [cvs, setCvs] = useState(null);
  const [checks, setChecks] = useState(null);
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
    const [c, h] = await Promise.all([
      api("/api/cv/", { token }).catch(onErr),
      api("/api/analysis/history", { token }).catch(onErr),
    ]);
    setCvs(c);
    setChecks(h);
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

  const firstName = (user?.full_name || "").split(" ")[0];

  return (
    <AppShell title="Overview">
      <div className="page-intro">
        <h2 className="page-title">{firstName ? `Hi ${firstName}.` : "Welcome back."}</h2>
        <p className="page-lead">Check your CV against a job you want, or build a new one from a template.</p>
      </div>

      <div className="start-grid">
        <Link to="/analyze" className="start start-primary">
          <h3 className="start-title">Check my CV against a job</h3>
          <p className="start-body">
            Paste a job description and upload your CV. See what matches, what's missing, and what to do next.
          </p>
          <span className="start-go">Start a check</span>
        </Link>
        <Link to="/templates" className="start">
          <h3 className="start-title">Build a CV</h3>
          <p className="start-body">Pick a template, fill in your details and download a PDF.</p>
          <span className="start-go">Choose a template</span>
        </Link>
      </div>

      <section className="block" aria-labelledby="checks-title">
        <div className="block-head">
          <h3 className="block-title" id="checks-title">
            Recent checks
          </h3>
        </div>
        <div className="panel">
          {checks === null ? (
            <ul className="rows">
              <RowSkeleton />
              <RowSkeleton />
            </ul>
          ) : checks.length === 0 ? (
            <div className="empty">
              <h3>No checks yet</h3>
              <p>Your first check takes about a minute: a job description, your CV, and you'll see where you stand.</p>
              <Link to="/analyze" className="btn btn-secondary">
                Check my CV
              </Link>
            </div>
          ) : (
            <ul className="rows">
              {checks.slice(0, 6).map((c) => {
                const v = verdictFor(c.fit_score);
                return (
                  <li key={c.analysis_id} className="row">
                    <Link to={`/analyze?analysis=${c.analysis_id}`} className="row-main">
                      <p className="row-title">
                        {c.job_title ? `${c.job_title}${c.company ? ` at ${c.company}` : ""}` : "Job check"}
                      </p>
                      <p className="row-meta">
                        {formatDate(c.created_at)}
                        {c.resume_file_name ? `, ${c.resume_file_name}` : ""}
                      </p>
                    </Link>
                    <span className={`mark mark-${v.tone} row-score`}>
                      {Math.round(c.fit_score)} {v.short}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="block" aria-labelledby="cvs-title">
        <div className="block-head">
          <h3 className="block-title" id="cvs-title">
            Your CVs
          </h3>
          {cvs?.length > 0 && (
            <Link to="/templates" className="btn btn-ghost btn-sm">
              New CV
            </Link>
          )}
        </div>
        <div className="panel">
          {cvs === null ? (
            <ul className="rows">
              <RowSkeleton />
              <RowSkeleton />
            </ul>
          ) : cvs.length === 0 ? (
            <div className="empty">
              <h3>No saved CVs</h3>
              <p>CVs you build, and optimized versions from your checks, are saved here.</p>
              <Link to="/templates" className="btn btn-secondary">
                Build a CV
              </Link>
            </div>
          ) : (
            <ul className="rows">
              {cvs.map((cv) => (
                <li key={cv.cv_id} className="row">
                  <Link to={`/build/${cv.template_id}?cvId=${cv.cv_id}`} className="row-main">
                    <p className="row-title">{cv.cv_name}</p>
                    <p className="row-meta">Edited {formatDate(cv.updated_at)}</p>
                  </Link>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setToDelete(cv)}
                    aria-label={`Delete ${cv.cv_name}`}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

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
