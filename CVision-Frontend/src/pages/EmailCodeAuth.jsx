/**
 * Passwordless sign-in, shared by Login and Signup.
 *
 *   step "email"  ->  POST /request-code  ->  step "code"  ->  POST /verify-code  ->  signed in
 *
 * What the server can answer on the code step, and what the screen does:
 *   400 wrong_code (attempts_left)     stay here, clear the box, say how many tries are left
 *   410 expired / too_many_attempts    go back to the email step with the reason: ask for a new code
 *   429 (Retry-After)                  say how long to wait
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout, { GoogleButton } from "./AuthLayout";

const CODE_LENGTH = 6;

function useCountdown(seconds) {
  const [endsAt, setEndsAt] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [endsAt]);
  const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  return [left, (s = seconds) => { setNow(Date.now()); setEndsAt(Date.now() + s * 1000); }];
}

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function EmailCodeAuth({ purpose, title, subtitle, footer, googleLabel, onSuccess }) {
  const { requestCode, verifyCode, loginWithGoogle } = useAuth();
  const isSignup = purpose === "signup";

  const [step, setStep] = useState("email");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(null); // "send" | "verify" | "google" | null

  const [expiresIn, startExpiry] = useCountdown(300);
  const [resendIn, startResend] = useCountdown(60);
  const codeRef = useRef(null);
  const emailRef = useRef(null);

  // Focus follows the step. On the code step, refocus once a check finishes: the box is
  // disabled while checking, and a disabled input can't take focus, so this waits for `busy`.
  useEffect(() => {
    if (busy) return;
    if (step === "code") codeRef.current?.focus();
    else emailRef.current?.focus();
  }, [step, busy]);

  const send = async () => {
    setError("");
    setInfo("");
    setBusy("send");
    try {
      const res = await requestCode(email.trim(), purpose, fullName.trim());
      startExpiry(res.expires_in);
      startResend(res.resend_in);
      setCode("");
      setStep("code");
    } catch (err) {
      if (err.status === 429 && err.retryAfter && step === "code") startResend(err.retryAfter);
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const verify = async (value) => {
    if (busy) return;
    setError("");
    setInfo("");
    setBusy("verify");
    try {
      await verifyCode(email.trim(), value);
      onSuccess();
    } catch (err) {
      const reason = err.data?.reason;
      if (reason === "expired" || reason === "too_many_attempts") {
        // The code is dead. Back to step one, email kept, with the reason on screen.
        setStep("email");
        setInfo(err.message);
      } else {
        setError(err.message);
        setCode("");
      }
      setBusy(null);
    }
  };

  const onCodeChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    if (digits.length === CODE_LENGTH) verify(digits); // pasted or typed the last digit
  };

  const handleGoogle = async () => {
    setError("");
    setBusy("google");
    const result = await loginWithGoogle();
    if (result.success) onSuccess();
    else setError(result.error);
    setBusy(null);
  };

  const changeEmail = () => {
    setStep("email");
    setError("");
    setInfo("");
    setCode("");
  };

  if (step === "code") {
    const expired = expiresIn === 0;
    return (
      <AuthLayout
        title="Check your email"
        subtitle={
          <>
            We sent a 6-digit code to <strong className="auth-email">{email.trim()}</strong>.{" "}
            <button type="button" className="link-btn" onClick={changeEmail}>
              Use a different email
            </button>
          </>
        }
        footer={footer}
      >
        <form
          className="auth-form auth-form-code"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === CODE_LENGTH) verify(code);
          }}
        >
          <div className="field">
            <label className="field-label" htmlFor="otp-code">
              Sign-in code
            </label>
            <input
              id="otp-code"
              ref={codeRef}
              className="input otp-input"
              value={code}
              onChange={onCodeChange}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={CODE_LENGTH}
              placeholder="000000"
              aria-invalid={!!error || undefined}
              aria-describedby="otp-status"
              disabled={busy === "verify" || expired}
              required
            />
            <p id="otp-status" className={`field-hint otp-status${expired ? " is-expired" : ""}`} aria-live="polite">
              {expired ? "This code has expired. Send a new one." : `Expires in ${clock(expiresIn)}`}
            </p>
          </div>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          {expired ? (
            <button type="button" className="btn btn-primary btn-block btn-lg" onClick={send} disabled={!!busy}>
              {busy === "send" ? <span className="spinner" aria-label="Sending" /> : "Send a new code"}
            </button>
          ) : (
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={!!busy || code.length < CODE_LENGTH}>
              {busy === "verify" ? <span className="spinner" aria-label="Checking code" /> : isSignup ? "Create account" : "Log in"}
            </button>
          )}

          {!expired && (
            <p className="otp-resend">
              Didn&apos;t get it? Check spam, or{" "}
              {resendIn > 0 ? (
                <span className="otp-resend-wait">resend in {clock(resendIn)}</span>
              ) : (
                <button type="button" className="link-btn" onClick={send} disabled={!!busy}>
                  send a new code
                </button>
              )}
            </p>
          )}
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={title} subtitle={subtitle} footer={footer}>
      <GoogleButton label={googleLabel} onClick={handleGoogle} disabled={!!busy} />

      <div className="auth-divider">
        <span>or with email</span>
      </div>

      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {isSignup && (
          <div className="field">
            <label className="field-label" htmlFor="auth-name">
              Full name
            </label>
            <input
              id="auth-name"
              className="input"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={100}
              required
            />
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="auth-email">
            Email
          </label>
          <input
            id="auth-email"
            ref={isSignup ? undefined : emailRef}
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error || undefined}
            required
          />
          <p className="field-hint">No password. We&apos;ll email you a 6-digit code.</p>
        </div>

        {info && (
          <p className="notice notice-info" role="status">
            {info}
          </p>
        )}
        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={!!busy}>
          {busy === "send" ? <span className="spinner" aria-label="Sending code" /> : "Email me a code"}
        </button>
      </form>

      {isSignup && (
        <p className="auth-privacy">
          We store the text of your CV and send it to OpenAI to run your checks. <Link to="/privacy">Privacy</Link>
        </p>
      )}
    </AuthLayout>
  );
}
