import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import Modal from "../components/ui/Modal";
import { useToast } from "../components/ui/Toast";
import { useAuth } from "../context/AuthContext";
import "./account.css";

const CONFIRM_WORD = "DELETE";

/** Who you're signed in as, what's stored, and the way to remove all of it. */
export default function Account() {
  const { user, deleteAccount, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const confirmed = typed.trim().toUpperCase() === CONFIRM_WORD;

  const close = useCallback(() => {
    if (deleting) return;
    setAsking(false);
    setTyped("");
    setError("");
  }, [deleting]);

  const confirmDelete = async (e) => {
    e.preventDefault();
    if (!confirmed || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await deleteAccount();
      logout();
      navigate("/", { replace: true });
      toast.success("Your account and everything in it has been deleted.");
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate("/login", { replace: true });
        return;
      }
      setError(err.message);
      setDeleting(false);
    }
  };

  return (
    <AppShell title="Account">
      <div className="acct">
        <section className="panel acct-card" aria-labelledby="acct-you">
          <h2 id="acct-you" className="block-title">
            Your account
          </h2>
          <dl className="acct-facts">
            <div>
              <dt>Name</dt>
              <dd>{user?.full_name || "Not available right now"}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email || "Not available right now"}</dd>
            </div>
          </dl>
        </section>

        <section className="panel acct-card" aria-labelledby="acct-data">
          <h2 id="acct-data" className="block-title">
            Your data
          </h2>
          <p className="acct-text">
            CVision keeps the text of the CVs you upload, the job descriptions you paste, your results and the CVs you
            build, until you delete them. <Link to="/privacy">Read how your data is handled</Link>
          </p>
          <h3 className="acct-sub">Delete my account and data</h3>
          <p className="acct-text">
            This removes your account and everything in it straight away. It can&apos;t be undone, so download any CV you
            want to keep first.
          </p>
          <button type="button" className="btn btn-danger" onClick={() => setAsking(true)}>
            Delete everything
          </button>
        </section>
      </div>

      <Modal
        open={asking}
        onClose={close}
        title="Delete your account and data?"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={close} disabled={deleting}>
              Keep my account
            </button>
            <button type="submit" form="delete-form" className="btn btn-danger" disabled={!confirmed || deleting}>
              {deleting ? <span className="spinner" aria-label="Deleting" /> : "Delete everything"}
            </button>
          </>
        }
      >
        <p>
          Your uploaded CV text, job checks, learning plans and every CV you built will be permanently deleted. Nobody,
          including us, can bring them back.
        </p>
        <form id="delete-form" className="field acct-confirm" onSubmit={confirmDelete}>
          <label className="field-label" htmlFor="delete-confirm">
            Type {CONFIRM_WORD} to confirm
          </label>
          <input
            id="delete-confirm"
            className="input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={deleting}
          />
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
        </form>
      </Modal>
    </AppShell>
  );
}
