import { useTheme } from "../../context/ThemeContext";
import "./brand.css";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" data-dark={dark}>
        {/* Sun rays fade out and the disc becomes a crescent when dark */}
        <g className="tt-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
        </g>
        <mask id="tt-moon">
          <rect width="24" height="24" fill="#fff" />
          <circle className="tt-bite" cx="24" cy="4" r="7" fill="#000" />
        </mask>
        <circle className="tt-disc" cx="12" cy="12" r="5" fill="currentColor" mask="url(#tt-moon)" />
      </svg>
    </button>
  );
}
