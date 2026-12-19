import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Logo from "../brand/Logo";
import ThemeToggle from "../brand/ThemeToggle";
import { useAuth } from "../../context/AuthContext";
import "./app.css";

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

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <div className="side-top">
        <Logo to="/dashboard" onClick={onNavigate} />
      </div>
      <nav className="side-nav" aria-label="Main">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} className="side-link" onClick={onNavigate}>
            <Icon name={n.icon} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-bottom">
        <div className="side-user">
          <span className="avatar" aria-hidden="true">
            {initials(user?.full_name, user?.email)}
          </span>
          <div className="side-user-text">
            <p className="side-user-name">{user?.full_name || "Your account"}</p>
            <p className="side-user-email">{user?.email}</p>
          </div>
        </div>
        <div className="side-actions">
          <ThemeToggle />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              logout();
              navigate("/", { replace: true });
            }}
          >
            Log out
          </button>
        </div>
      </div>
    </>
  );
}

/** Layout for signed-in pages: sidebar on desktop, a slide-in drawer on mobile. */
export default function AppShell({ title, actions, children, wide = false }) {
  const [drawer, setDrawer] = useState(false);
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
    <div className="shell">
      <aside className="side" aria-label="Sidebar">
        <SidebarContent />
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
