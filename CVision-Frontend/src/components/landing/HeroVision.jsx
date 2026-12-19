import { useEffect, useLayoutEffect, useRef, useState } from "react";

/*
  The hero demo: CVision reading a CV against a job description.
  A lens moves to each piece of evidence in the CV; the phrase gets a blue-pencil
  highlight and a margin note, and the matching requirement on the JD is ticked.
  The one requirement with no evidence is circled in red pen. Then a verdict slip.

  Sample person and company are fictional.
*/

const REQUIREMENTS = [
  { label: "3+ years building with React", note: "4 yrs React" },
  { label: "TypeScript", note: "TypeScript" },
  { label: "Designing REST APIs", note: "REST APIs" },
  { label: "Accessibility (WCAG 2.1)", note: "WCAG work" },
  { label: "Kubernetes in production", note: null }, // the gap
];

// step: 0 idle · 1–4 evidence found · 5 searching for the gap · 6 verdict · 7 clearing
const TIMINGS = [900, 1400, 1400, 1400, 1400, 1700, 4200, 700];
const FINAL_STEP = 6;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = (e) => setReduced(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export default function HeroVision() {
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(true);
  const deskRef = useRef(null);
  const sheetRef = useRef(null);
  const targets = useRef([]); // evidence phrases 0–3, skills line 4
  const [lens, setLens] = useState({ x: 0, y: 0, show: false });

  const shown = reduced ? FINAL_STEP : step;

  // Only animate while the hero is on screen and the tab is visible.
  useEffect(() => {
    const el = deskRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    const onVis = () => setVisible(!document.hidden && el.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  useEffect(() => {
    if (reduced || !visible) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % TIMINGS.length), TIMINGS[step]);
    return () => clearTimeout(t);
  }, [step, reduced, visible]);

  // Move the lens to the phrase being read.
  useLayoutEffect(() => {
    const place = () => {
      const idx = shown >= 1 && shown <= 5 ? shown - 1 : null;
      const el = idx !== null ? targets.current[idx] : null;
      const sheet = sheetRef.current;
      if (!el || !sheet) {
        setLens((l) => ({ ...l, show: false }));
        return;
      }
      const s = sheet.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // Positions in the sheet's own (unrotated) space are close enough at this tilt.
      setLens({
        x: r.left - s.left + Math.min(r.width, 140) / 2,
        y: r.top - s.top + r.height / 2,
        show: true,
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [shown]);

  const found = (i) => shown >= i + 1 && shown < 7;
  const gapFlagged = shown >= 5 && shown < 7;
  const verdict = shown === 6;
  const ref = (i) => (el) => (targets.current[i] = el);

  return (
    <div
      className="desk"
      ref={deskRef}
      role="img"
      aria-label="Animated example: CVision reads a CV against a job description, finds evidence for four of five requirements, flags Kubernetes as missing, and gives the verdict: can optimize."
    >
      {/* Job description, behind */}
      <div className="sheet sheet-jd" aria-hidden="true">
        <p className="jd-kicker">Job description</p>
        <h3 className="jd-title">Frontend Engineer</h3>
        <p className="jd-company">Lumen Health, remote</p>
        <p className="jd-section">What you'll need</p>
        <ul className="jd-reqs">
          {REQUIREMENTS.map((r, i) => {
            const isGap = r.note === null;
            const state = isGap ? (gapFlagged ? "missing" : "idle") : found(i) ? "met" : "idle";
            return (
              <li key={r.label} className="jd-req" data-state={state}>
                <span className="jd-box">
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    {isGap ? (
                      <path className="jd-x" d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
                    ) : (
                      <path className="jd-check" d="M3.5 8.5l3 3 6-7" />
                    )}
                  </svg>
                </span>
                <span className="jd-label">{r.label}</span>
                {isGap && (
                  <svg className="redpen-ring" viewBox="0 0 220 44" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M14 26c-6-13 38-20 92-20s104 5 106 17c2 13-50 18-104 17C54 39 8 36 10 22c1-6 9-10 20-12" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
        <p className="jd-gapnote" data-on={gapFlagged}>Not in your CV</p>
      </div>

      {/* CV, in front */}
      <div className="sheet sheet-cv" ref={sheetRef} aria-hidden="true">
        <header className="cv-head">
          <h3 className="cv-name">Jordan Ellis</h3>
          <p className="cv-role">Frontend developer in Lagos</p>
        </header>

        <p className="cv-section">Experience</p>
        <p className="cv-job">
          Frontend Developer, <em>Northwind Labs</em>
          <span className="cv-date">2021 to now</span>
        </p>
        <ul className="cv-bullets">
          <li>
            Built a patient booking app in{" "}
            <mark ref={ref(0)} className="hl" data-on={found(0)}>React, used daily for 4 years</mark>{" "}
            by 40,000 people.
            <span className="margin-note" data-on={found(0)}>{REQUIREMENTS[0].note}</span>
          </li>
          <li>
            Moved the codebase to{" "}
            <mark ref={ref(1)} className="hl" data-on={found(1)}>TypeScript</mark>, cutting runtime
            errors by a third.
            <span className="margin-note" data-on={found(1)}>{REQUIREMENTS[1].note}</span>
          </li>
          <li>
            <mark ref={ref(2)} className="hl" data-on={found(2)}>Designed REST API contracts</mark>{" "}
            with the backend team.
            <span className="margin-note" data-on={found(2)}>{REQUIREMENTS[2].note}</span>
          </li>
          <li>
            Led an{" "}
            <mark ref={ref(3)} className="hl" data-on={found(3)}>accessibility audit, fixing 120 WCAG issues</mark>.
            <span className="margin-note" data-on={found(3)}>{REQUIREMENTS[3].note}</span>
          </li>
        </ul>

        <p className="cv-section">Education</p>
        <p className="cv-job">
          BSc Computer Science, <em>University of Lagos</em>
          <span className="cv-date">2020</span>
        </p>

        <p className="cv-section">Skills</p>
        <p className="cv-skills" ref={ref(4)}>
          React, TypeScript, Node.js, Jest, Figma
        </p>

        <div
          className="lens"
          data-show={lens.show}
          data-searching={shown === 5}
          style={{ transform: `translate(${lens.x}px, ${lens.y}px)` }}
        >
          <span className="lens-ring" />
        </div>
      </div>

      {/* Verdict */}
      <div className="verdict" data-on={verdict} aria-hidden="true">
        <p className="verdict-title">Verdict: you can optimize</p>
        <div className="verdict-bar">
          {REQUIREMENTS.map((r) => (
            <span key={r.label} data-gap={r.note === null} />
          ))}
        </div>
        <p className="verdict-text">
          4 of 5 requirements have evidence. Kubernetes is missing: apply with a sharper CV, or learn
          it first in about 3 weeks.
        </p>
      </div>
    </div>
  );
}
