import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AiOutlinePlus } from "react-icons/ai";
import AppShell from "../components/app/AppShell";
import JobsTable from "../components/app/JobsTable";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import "./dashboard.css";

/** Every job you've checked, with its answer and stage. */
export default function Jobs() {
  const { token, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [checks, setChecks] = useState(null);

  const onErr = useCallback(
    (err) => {
      if (err.status === 401) {
        logout();
        navigate("/login", { replace: true });
      } else toast.error(err.message);
    },
    [logout, navigate, toast]
  );

  const load = useCallback(
    () =>
      api("/api/analysis/history", { token })
        .then(setChecks)
        .catch((err) => {
          onErr(err);
          setChecks([]);
        }),
    [token, onErr]
  );

  useEffect(() => {
    load();
  }, [load]);

  const setStage = async (check, stage) => {
    setChecks((list) => list.map((c) => (c.analysis_id === check.analysis_id ? { ...c, stage } : c)));
    try {
      await api(`/api/analysis/${check.analysis_id}/stage`, { method: "PATCH", body: { stage }, token });
    } catch (err) {
      onErr(err);
      load();
    }
  };

  return (
    <AppShell
      title="Jobs"
      actions={
        <Link to="/analyze" className="btn btn-primary btn-sm">
          <AiOutlinePlus aria-hidden="true" /> Check a job
        </Link>
      }
    >
      <div className="ov">
        <h2 className="ov-hi">Your jobs</h2>
        {checks === null ? (
          <div className="next next-loading" aria-hidden="true">
            <span className="skeleton" style={{ width: "60%", height: 18 }} />
            <span className="skeleton" style={{ width: "40%", height: 18 }} />
          </div>
        ) : checks.length === 0 ? (
          <div className="ov-card">
            <p className="ov-card-title">No jobs yet</p>
            <p className="ov-card-empty">Check your CV against a job you want, and it will be filed here with its answer.</p>
            <Link to="/analyze" className="btn btn-primary" style={{ marginTop: 16 }}>
              Check a job
            </Link>
          </div>
        ) : (
          <JobsTable checks={checks} onStage={setStage} caption="All your jobs" />
        )}
      </div>
    </AppShell>
  );
}
