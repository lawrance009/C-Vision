import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import {
  AiFillCheckCircle,
  AiFillCloseCircle,
  AiOutlineClockCircle,
  AiOutlineEdit,
  AiOutlineFilePdf,
  AiOutlineLoading3Quarters,
} from "react-icons/ai";

const STATE_ICON = {
  met: <AiFillCheckCircle />,
  missing: <AiFillCloseCircle />,
  reading: <AiOutlineLoading3Quarters className="spin" />,
  waiting: <AiOutlineClockCircle />,
};

const REQS = [
  { label: "3+ years of React", met: true },
  { label: "TypeScript in production", met: true },
  { label: "Designing REST APIs", met: true },
  { label: "Accessibility (WCAG 2.1)", met: true },
  { label: "Kubernetes in production", met: false },
];
const STEP_MS = 750;
const HOLD_MS = 3800;

/**
 * Glass card over the hero photo: CVision reading a CV against a job, one
 * requirement at a time, then giving the verdict. Loops while on screen.
 */
export default function HeroScan() {
  const reduce = useReducedMotion();
  const [step, setStep] = useState(reduce ? REQS.length : 0);
  const [visible, setVisible] = useState(true);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduce || !visible) return;
    const done = step >= REQS.length;
    const id = setTimeout(() => setStep(done ? 0 : step + 1), done ? HOLD_MS : step === 0 ? 1000 : STEP_MS);
    return () => clearTimeout(id);
  }, [step, visible, reduce]);

  const shown = reduce ? REQS.length : step;
  const met = REQS.slice(0, shown).filter((r) => r.met).length;
  const finished = shown >= REQS.length;

  return (
    <div className="scan" ref={ref} aria-hidden="true">
      <div className="scan-file">
        <span className="scan-doc">
          <AiOutlineFilePdf />
        </span>
        <span>
          <strong>Jordan_Ellis_CV.pdf</strong>
          <span className="scan-for">against Frontend Engineer, Lumen Health</span>
        </span>
      </div>

      <ul className="scan-list">
        {REQS.map((r, i) => {
          const state = i < shown ? (r.met ? "met" : "missing") : i === shown ? "reading" : "waiting";
          return (
            <li key={r.label} className="scan-row" data-state={state}>
              <span className="scan-icon">{STATE_ICON[state]}</span>
              <span className="scan-label">{r.label}</span>
              <span className="scan-state">
                {state === "met" ? "Found" : state === "missing" ? "Missing" : state === "reading" ? "Reading" : ""}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="scan-foot">
        <p className="scan-verdict" data-show={finished}>
          <span className="scan-vicon">{finished ? <AiOutlineEdit /> : <AiOutlineLoading3Quarters className="spin" />}</span>
          {finished ? (
            <>
              <strong>You can optimize.</strong> {met} of {REQS.length} have evidence.
            </>
          ) : (
            <>Checking requirement {Math.min(shown + 1, REQS.length)} of {REQS.length}</>
          )}
        </p>
      </div>
    </div>
  );
}
