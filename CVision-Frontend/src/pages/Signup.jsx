import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { GoogleButton, PasswordField } from "./AuthLayout";

export default function Signup() {
  const { signup, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);

  const tooShort = password.length > 0 && password.length < 8;

  const finish = (result) => {
    if (result.success) navigate("/dashboard", { replace: true });
    else setError(result.error);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setError("");
    setBusy("password");
    finish(await signup(email, password, fullName));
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
      title="Create your account"
      subtitle="Check your CV against real jobs and keep every version in one place."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <GoogleButton label="Sign up with Google" onClick={handleGoogle} disabled={!!busy} />

      <div className="auth-divider">
        <span>or with email</span>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <div className="field">
          <label className="field-label" htmlFor="signup-name">
            Full name
          </label>
          <input
            id="signup-name"
            className="input"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={100}
            required
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <PasswordField
          id="signup-password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          hint={tooShort ? `${8 - password.length} more characters needed` : "At least 8 characters"}
          invalid={tooShort}
        />

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={!!busy}>
          {busy === "password" ? <span className="spinner" aria-label="Creating account" /> : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}
