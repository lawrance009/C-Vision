import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import Logo from "../brand/Logo";
import ThemeToggle from "../brand/ThemeToggle";
import { useAuth } from "../../context/AuthContext";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#outcomes", label: "Results" },
  { href: "#templates", label: "Templates" },
  { href: "#faq", label: "Questions" },
];

export default function Navbar() {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panelRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock page scroll, close on Escape, and move focus into the menu while it's open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    panelRef.current?.querySelector("a")?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close the menu if the screen grows to desktop width.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const on = (e) => e.matches && setOpen(false);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const close = () => setOpen(false);

  return (
    <>
    {createPortal(
      <AnimatePresence>
        {open && (
          // Rendered on <body>: the header's backdrop blur would otherwise trap a fixed overlay inside it.
          <motion.div
            className="nav-scrim"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          />
        )}
      </AnimatePresence>,
      document.body
    )}
    <header className="nav" data-scrolled={scrolled || open}>
      <div className="container nav-inner">
        <Logo onClick={close} />

        <nav className="nav-links" aria-label="Sections">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>

        <div className="nav-actions">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm nav-cta">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm nav-login">
                Log in
              </Link>
              <Link to="/signup" className="btn btn-primary btn-sm nav-cta">
                Get started
              </Link>
            </>
          )}
          <button
            type="button"
            className="nav-burger"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
            <motion.div
              id="mobile-menu"
              ref={panelRef}
              className="nav-panel"
              initial={{ opacity: 0, y: -12, clipPath: "inset(0 0 100% 0)" }}
              animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }}
              exit={{ opacity: 0, y: -8, clipPath: "inset(0 0 100% 0)" }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              <nav aria-label="Sections" className="container nav-panel-links">
                {LINKS.map((l, i) => (
                  <motion.a
                    key={l.href}
                    href={l.href}
                    onClick={close}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06 + i * 0.04, duration: 0.24 }}
                  >
                    {l.label}
                  </motion.a>
                ))}
                <div className="nav-panel-actions">
                  {isAuthenticated ? (
                    <Link to="/dashboard" className="btn btn-primary btn-block" onClick={close}>
                      Open dashboard
                    </Link>
                  ) : (
                    <>
                      <Link to="/signup" className="btn btn-primary btn-block" onClick={close}>
                        Get started
                      </Link>
                      <Link to="/login" className="btn btn-secondary btn-block" onClick={close}>
                        Log in
                      </Link>
                    </>
                  )}
                </div>
              </nav>
            </motion.div>
        )}
      </AnimatePresence>
    </header>
    </>
  );
}
