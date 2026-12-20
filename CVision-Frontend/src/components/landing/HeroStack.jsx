import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CVDocument, PaperPreview } from "../cv/CVDocument";
import { SAMPLE_CV } from "../../lib/templates";

/**
 * Right side of the hero: our four templates as real, filled-in pages (not screenshots),
 * in two overlapping pairs. Modern sits under Classic, Swiss under Sidebar.
 * On hover the stack fans out and tilts to the right, so each layout shows.
 * Order in the DOM is the paint order: back cards first.
 */
const CARDS = [
  { key: "modern", name: "Modern" },
  { key: "swiss", name: "Swiss" },
  { key: "classic", name: "Classic" },
  { key: "sidebar", name: "Sidebar" },
];

export default function HeroStack({ to }) {
  return (
    <Link to={to} className="stack" aria-label="See the four CV templates: Modern, Classic, Sidebar and Swiss">
      {CARDS.map((c) => (
        <div key={c.key} className={`stack-card stack-${c.key}`} aria-hidden="true">
          <PaperPreview className="stack-paper">
            <CVDocument cv={SAMPLE_CV} layout={c.key} />
          </PaperPreview>
          <span className="stack-name">{c.name}</span>
        </div>
      ))}
    </Link>
  );
}

/**
 * The same four pages along the bottom of the final call to action. They wait below the
 * panel's edge and slide up out of it, one after another, the first time the panel scrolls
 * into view. Once they've landed, hovering fans them out and tilts them right, like the hero.
 */
const ROW = [
  { key: "modern", name: "Modern" },
  { key: "classic", name: "Classic" },
  { key: "sidebar", name: "Sidebar" },
  { key: "swiss", name: "Swiss" },
];

export function CtaStack({ to }) {
  const ref = useRef(null);
  // "waiting" (below the edge) -> "rising" (staggered slide-up) -> "landed" (hover works, no delays)
  // No animation wanted (or possible): start landed.
  const [phase, setPhase] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)
      ? "landed"
      : "waiting"
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || phase !== "waiting") return;
    let timer;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setPhase("rising");
        timer = setTimeout(() => setPhase("landed"), 1500);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- runs once; phase starts "waiting" or never animates

  return (
    <Link
      ref={ref}
      to={to}
      className="cta-stack"
      data-phase={phase}
      aria-label="See the four CV templates: Modern, Classic, Sidebar and Swiss"
    >
      {ROW.map((c) => (
        <div key={c.key} className={`cta-card cta-${c.key}`} aria-hidden="true">
          <PaperPreview className="stack-paper">
            <CVDocument cv={SAMPLE_CV} layout={c.key} />
          </PaperPreview>
        </div>
      ))}
    </Link>
  );
}
