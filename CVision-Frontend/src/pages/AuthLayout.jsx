import { useState } from "react";
import { Link } from "react-router-dom";
import Logo from "../components/brand/Logo";
import ThemeToggle from "../components/brand/ThemeToggle";
import GoogleIcon from "../components/brand/GoogleIcon";
import "./auth.css";

export function GoogleButton({ label, onClick, disabled }) {
  return (
    <button type="button" className="btn-google" onClick={onClick} disabled={disabled}>
      <GoogleIcon size={18} />
      <span>{label}</span>
    </button>
  );
}

export function PasswordField({ id, label, value, onChange, autoComplete, hint, invalid }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="password-wrap">
        <input
          id={id}
          className="input"
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          required
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <div className="auth-main">
        <header className="auth-top">
          <Logo />
          <ThemeToggle />
        </header>
        <div className="auth-form-wrap">
          <h1 className="auth-title">{title}</h1>
          {subtitle && <p className="auth-sub">{subtitle}</p>}
          {children}
          {footer && <p className="auth-switch">{footer}</p>}
        </div>
        <p className="auth-legal">
          <Link to="/">Back to CVision</Link>
        </p>
      </div>

      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-aside-inner">
          <div className="auth-sheet">
            <p className="as-name">Your CV</p>
            <p className="as-line">
              Led a team of four to ship a <mark>React Native</mark> app.
            </p>
            <p className="as-line">
              Cut onboarding time by <mark>35%</mark> with a new flow.
            </p>
            <p className="as-line as-muted">Volunteer tutor, weekends since 2022.</p>
            <span className="as-note as-note-1">matches "mobile apps"</span>
            <span className="as-note as-note-2">measurable impact</span>
          </div>
          <p className="auth-aside-quote">Every claim in your new CV comes from your real one.</p>
        </div>
      </aside>
    </div>
  );
}
