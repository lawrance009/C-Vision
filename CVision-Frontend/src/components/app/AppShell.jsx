import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Logo from "../brand/Logo";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import "./app.css";

const COLLAPSE_KEY = "cvision-sidebar-collapsed";

const NAV = [
  { to: "/dashboard", label: "Overview", icon: "overview" },
  { to: "/jobs", label: "Jobs", icon: "jobs" },
  { to: "/analyze", label: "Check a job", icon: "check" },
  { to: "/templates", label: "Build a CV", icon: "build" },
];

function Icon({ name }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  if (name === "overview")
    return (
      <svg {...common}>
        <path d="M4 5h7v6H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 13h7v6H4z" />
      </svg>
    );
  if (name === "jobs")
    return (
      <svg {...common}>
        <rect x="3.5" y="7" width="17" height="12.5" rx="2" />
        <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17" />
      </svg>
    );
  if (name === "check")
    return (
      <svg {...common}>
        <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5Z" />
        <circle cx="12" cy="14" r="2.8" />
        <path d="M14 16l2.2 2.2" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5Z" />
      <path d="M9 11h6M9 14.5h6M9 18h3" />
    </svg>
  );
}

function initials(name = "", email = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length) return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
  return (email[0] || "?").toUpperCase();
}

/**
 * The account button at the foot of the sidebar: avatar + name. Clicking it opens a small
 * menu with the person's email, a Light / Dark switch and Log out.
 */
function AccountMenu({ collapsed }) {
  const { user, logout } = useAuth();
  const { theme, chooseTheme } = useTheme();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();
  const name = user?.full_name || "Your account";

  // Close on a click outside or on Escape (Escape puts focus back on the button).
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !wrapRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="account" ref={wrapRef}>
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            className="account-menu"
            data-side={collapsed ? "right" : "top"}
            role="dialog"
            aria-label="Account"
            initial={{ opacity: 0, y: collapsed ? 0 : 6, x: collapsed ? -6 : 0, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            exit={{ opacity: 0, y: collapsed ? 0 : 4, x: collapsed ? -4 : 0, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="account-menu-head">
              <p className="account-menu-name">{name}</p>
              <p className="account-menu-email">{user?.email}</p>
            </div>

            <div className="account-menu-section">
              <p className="account-menu-label" id={`${panelId}-theme`}>
                Appearance
              </p>
              <div className="segmented" role="radiogroup" aria-labelledby={`${panelId}-theme`}>
                {[
                  { value: "light", label: "Light", icon: <SunIcon /> },
                  { value: "dark", label: "Dark", icon: <MoonIcon /> },
                ].map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={theme === o.value}
                    className="segmented-option"
                    onClick={() => chooseTheme(o.value)}
                  >
                    {o.icon}
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <Link to="/account" className="account-menu-item" onClick={() => setOpen(false)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
              Account and data
            </Link>

            <button
              type="button"
              className="account-menu-item account-menu-logout"
              onClick={() => {
                logout();
                navigate("/", { replace: true });
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10" />
              </svg>
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        ref={buttonRef}
        type="button"
        className="account-button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={collapsed ? `${name}: account and settings` : undefined}
        title={collapsed ? name : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden="true">
          {initials(user?.full_name, user?.email)}
        </span>
        <span className="account-name">{name}</span>
        <svg className="account-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 10l4-4 4 4M8 14l4 4 4-4" />
        </svg>
      </button>
    </div>
  );
}

function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
    </svg>
  );
}

function SidebarContent({ onNavigate, collapsed = false }) {
  return (
    <>
      <div className="side-top">
        <Logo to="/dashboard" onClick={onNavigate} />
      </div>
      <nav className="side-nav" aria-label="Main">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            className="side-link"
            onClick={onNavigate}
            title={collapsed ? n.label : undefined}
          >
            <Icon name={n.icon} />
            {/* Visually hidden when collapsed, still read by screen readers */}
            <span className="side-link-label">{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-bottom">
        <AccountMenu collapsed={collapsed} />
      </div>
    </>
  );
}

/** Layout for signed-in pages: sidebar on desktop, a slide-in drawer on mobile. */
export default function AppShell({ title, actions, children, wide = false }) {
  const [drawer, setDrawer] = useState(false);
  // Remembered between visits. Each page mounts its own shell, so it's read on mount.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  // Each page mounts its own shell (routes are keyed by path), so the drawer
  // starts closed after navigation without needing an effect.

  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  return (
    <div className="shell" data-collapsed={collapsed}>
      <aside className="side" aria-label="Sidebar">
        <SidebarContent collapsed={collapsed} />
        {/* Sits on the line between the sidebar and the page */}
        <button
          type="button"
          className="side-collapse"
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14.5 6.5L9 12l5.5 5.5" />
          </svg>
        </button>
      </aside>

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              className="drawer-scrim"
              onClick={() => setDrawer(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24 }}
            />
            <motion.aside
              className="drawer"
              aria-label="Menu"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38, mass: 0.9 }}
            >
              <SidebarContent onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="shell-main">
        <header className="topbar">
          <button
            type="button"
            className="topbar-menu"
            aria-label="Open menu"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
          <h1 className="topbar-title">{title}</h1>
          {actions && <div className="topbar-actions">{actions}</div>}
        </header>
        <main className={`shell-content${wide ? " shell-content-wide" : ""}`}>{children}</main>
      </div>
    </div>
  );
}
