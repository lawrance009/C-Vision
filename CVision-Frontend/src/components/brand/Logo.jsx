import { Link } from "react-router-dom";
import "./brand.css";

/** The mark: a CV sheet with a lens reading it. */
export function LogoMark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <rect width="32" height="32" rx="7" fill="var(--pencil)" />
      <path
        d="M10 6.5h8.5l4.5 4.5v13a1.5 1.5 0 0 1-1.5 1.5H10A1.5 1.5 0 0 1 8.5 24V8A1.5 1.5 0 0 1 10 6.5Z"
        fill="#fff"
      />
      <path d="M12 12h6M12 15.5h8" stroke="#2457f5" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="18.5" cy="20.5" r="3.6" fill="none" stroke="#10203f" strokeWidth="1.8" />
      <circle cx="18.5" cy="20.5" r="1.2" fill="#10203f" />
    </svg>
  );
}

export default function Logo({ to = "/", size = 28, onClick }) {
  return (
    <Link to={to} className="logo" aria-label="CVision home" onClick={onClick}>
      <LogoMark size={size} />
      <span className="logo-word">CVision</span>
    </Link>
  );
}
