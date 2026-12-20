import { AiFillCheckCircle } from "react-icons/ai";
import { FiArrowLeft } from "react-icons/fi";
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

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth">
      <div className="auth-main">
        <header className="auth-top">
          <div className="auth-brand">
            <Link to="/" className="auth-back" aria-label="Back to the home page" title="Back to the home page">
              <FiArrowLeft aria-hidden="true" />
            </Link>
            <span className="auth-brand-rule" aria-hidden="true" />
            <Logo />
          </div>
          <ThemeToggle />
        </header>
        <div className="auth-form-wrap">
          <h1 className="auth-title">{title}</h1>
          {subtitle && <p className="auth-sub">{subtitle}</p>}
          {children}
          {footer && <p className="auth-switch">{footer}</p>}
        </div>
      </div>

      <aside className="auth-aside" aria-hidden="true">
        <img className="auth-photo" src="/img/auth-desk.webp" alt="" />
        <div className="auth-aside-inner">
          <p className="auth-aside-quote">Every claim in your new CV comes from your real one.</p>
          <ul className="auth-proof">
            <li>
              <AiFillCheckCircle /> Each requirement checked against your CV
            </li>
            <li>
              <AiFillCheckCircle /> Nothing invented to raise a score
            </li>
            <li>
              <AiFillCheckCircle /> Free PDF download
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
