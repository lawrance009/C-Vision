import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { GoogleButton, PasswordField } from "./AuthLayout";

export default function Login() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const next = location.state?.from || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null); // "password" | "google" | null

  const finish = (result) => {
    if (result.success) navigate(next, { replace: true });
    else setError(result.error);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy("password");
    finish(await login(email, password));
    setBusy(null);
  };

  const handleGoogle = async () => {
    setError("");
    setBusy("google");
    finish(await loginWithGoogle());
    setBusy(null);
  };

  return (
    <AuthLayout
      title="Log in to CVision"
      subtitle="Pick up where you left off."
      footer={
        <>
          New to CVision? <Link to="/signup">Create an account</Link>
        </>
      }
    >
      <GoogleButton label="Continue with Google" onClick={handleGoogle} disabled={!!busy} />

      <div className="auth-divider">
        <span>or with email</span>
      </div>

      <form onSubmit={handleSubmit} className="auth-form" noValidate={false}>
        <div className="field">
          <label className="field-label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error || undefined}
            required
          />
        </div>

        <PasswordField
          id="login-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          invalid={!!error}
        />

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={!!busy}>
          {busy === "password" ? <span className="spinner" aria-label="Logging in" /> : "Log in"}
        </button>
      </form>
    </AuthLayout>
  );
}
