import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ROLES, cvLines, extractReqs, matchReqs } from "./heroData";
import { verdictFor } from "../../lib/verdict";

const SAMPLE_PASTE =
  "We're hiring a frontend engineer. You'll build features in React and TypeScript, work with our REST APIs, write tests, and help us deploy on AWS with Docker.";

/** Split a line into plain text and highlighted evidence, numbered by requirement. */
function Line({ line, hits }) {
  const mine = hits.filter((h) => h.hit?.id === line.id).sort((a, b) => a.hit.start - b.hit.start);
  if (mine.length === 0) return line.text;
  const parts = [];
  let at = 0;
  mine.forEach((h, i) => {
    if (h.hit.start < at) return; // overlapping evidence: keep the first
    parts.push(line.text.slice(at, h.hit.start));
    parts.push(
      <mark key={h.n} className="lab-mark" data-mark={h.n} style={{ "--d": `${0.75 + i * 0.12}s` }}>
        {line.text.slice(h.hit.start, h.hit.end)}
        <sup className="lab-sup">{h.n}</sup>
      </mark>
    );
    at = h.hit.end;
  });
  parts.push(line.text.slice(at));
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

export default function HeroLab({ checkLink }) {
  const reduce = useReducedMotion();
  const [roleKey, setRoleKey] = useState(ROLES[0].key);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState(SAMPLE_PASTE);
  const [pastedReqs, setPastedReqs] = useState(() => extractReqs(SAMPLE_PASTE));
  const [wires, setWires] = useState([]);
  const bodyRef = useRef(null);

  const role = ROLES.find((r) => r.key === roleKey);
  const lines = useMemo(() => cvLines(role.cv), [role]);
  const reqs = pasting ? pastedReqs : role.reqs;
  const results = useMemo(() => matchReqs(reqs, lines), [reqs, lines]);
  const met = results.filter((r) => r.hit).length;
  const verdict = results.length ? verdictFor((met / results.length) * 100) : null;
  const runKey = `${pasting ? "paste" : roleKey}:${results.map((r) => r.label).join("|")}`;

  // Re-read requirements shortly after typing stops.
  useEffect(() => {
    if (!pasting) return;
    const id = setTimeout(() => setPastedReqs(extractReqs(text)), 300);
    return () => clearTimeout(id);
  }, [text, pasting]);

  // Draw a wire from each requirement to the line of the CV that proves it.
  // Skipped when the layout stacks (phones), where the numbers do the linking.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const measure = () => {
      const box = body.getBoundingClientRect();
      const page = body.querySelector(".lab-cv")?.getBoundingClientRect();
      const next = [];
      for (const r of results) {
        if (!r.hit) continue;
        const from = body.querySelector(`[data-req="${r.n}"]`);
        const to = body.querySelector(`[data-mark="${r.n}"]`);
        if (!from || !to || !page) continue;
        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        if (page.left < a.right + 24) return setWires([]); // stacked layout
        // Run only through the gutter: from the requirement row to the page edge, level with the evidence.
        const x1 = a.right - box.left + 8;
        const y1 = a.top + a.height / 2 - box.top;
        const x2 = page.left - box.left - 2;
        const y2 = b.top + b.height / 2 - box.top;
        const dx = (x2 - x1) * 0.55;
        next.push({ n: r.n, x1, y1, x2, y2, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` });
      }
      setWires(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(body);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [results]);

  const choose = (key) => {
    setPasting(key === "paste");
    if (key !== "paste") setRoleKey(key);
  };

  const wireDelay = (i) => (reduce ? 0 : (pasting ? 0.1 : 0.95) + i * 0.12);

  return (
    <div className="lab">
      <div className="lab-tabs" role="group" aria-label="Try a sample job">
        {ROLES.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={!pasting && r.key === roleKey}
            className="lab-tab"
            onClick={() => choose(r.key)}
          >
            {r.tab}
          </button>
        ))}
        <button type="button" aria-pressed={pasting} className="lab-tab lab-tab-paste" onClick={() => choose("paste")}>
          Paste a job
        </button>
      </div>

      <div className="lab-body" ref={bodyRef}>
        <div className="lab-job">
          {pasting ? (
            <label className="lab-paste">
              <span className="lab-kicker">Paste a job description</span>
              <textarea
                className="lab-textarea"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                spellCheck="false"
              />
              <span className="lab-hint">Checked against {role.cv.name}'s sample CV. Your own CV comes next.</span>
            </label>
          ) : (
            <header className="lab-jobhead">
              <span className="lab-kicker">Job description</span>
              <h3 className="lab-jobtitle">{role.job}</h3>
              <p className="lab-company">{role.company}</p>
            </header>
          )}

          {results.length === 0 ? (
            <p className="lab-empty">No skills spotted yet. Paste a listing that names the tools or experience it needs.</p>
          ) : (
            <ol className="lab-reqs" key={runKey}>
              {results.map((r, i) => (
                <li key={r.label} className="lab-req" data-req={r.n} data-state={r.hit ? "met" : "missing"} style={{ "--d": `${reduce ? 0 : 0.9 + i * 0.12}s` }}>
                  <span className="lab-n" aria-hidden="true">
                    {r.n}
                  </span>
                  <span className="lab-label">
                    {r.label}
                    {!r.hit && (
                      <svg className="lab-circle" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M8,22 C10,6 70,3 120,5 C175,7 196,14 193,24 C189,36 120,38 70,36 C28,34 4,30 12,15" />
                      </svg>
                    )}
                  </span>
                  <span className="lab-status">{r.hit ? "Found" : "Not in this CV"}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="lab-verdict" aria-live="polite">
            {verdict ? (
              <>
                <div className="lab-bar" aria-hidden="true">
                  {results.map((r) => (
                    <span key={r.label} data-state={r.hit ? "met" : "missing"} />
                  ))}
                </div>
                <p className="lab-vtext">
                  <strong className="lab-vtitle" data-tone={verdict.tone}>
                    {verdict.title}.
                  </strong>{" "}
                  {met} of {results.length} requirements have evidence in this CV.
                </p>
              </>
            ) : (
              <p className="lab-vtext">Paste a job description to see the verdict.</p>
            )}
            <Link to={checkLink} className="btn btn-secondary">
              Try it with your CV
            </Link>
          </div>
        </div>

        <svg className="lab-wires" aria-hidden="true" key={`w-${runKey}`}>
          {wires.map((w, i) => (
            <g key={w.n}>
              <motion.path
                d={w.d}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ delay: wireDelay(i), duration: reduce ? 0 : 0.55, ease: [0.4, 0, 0.2, 1] }}
              />
              <circle cx={w.x1} cy={w.y1} r="2.5" />
              <motion.circle
                cx={w.x2}
                cy={w.y2}
                r="3"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: wireDelay(i) + (reduce ? 0 : 0.5), duration: 0.2 }}
              />
            </g>
          ))}
        </svg>

        <div className="lab-cv" key={`cv-${pasting ? "p" : roleKey}`}>
          {!reduce && !pasting && <span className="lab-scan" aria-hidden="true" />}
          <p className="lab-cvname">{role.cv.name}</p>
          <p className="lab-cvtitle">{role.cv.title}</p>
          {role.cv.sections.map((s, si) => (
            <div key={s.h} className="lab-sec">
              <p className="lab-h">{s.h}</p>
              <p className="lab-role">
                <span>
                  <Line line={{ id: `${si}-role`, text: s.role }} hits={results} />
                </span>
                {s.date && <span className="lab-date">{s.date}</span>}
              </p>
              {s.lines.length > 0 && (
                <ul className="lab-lines">
                  {s.lines.map((l, li) => (
                    <li key={li}>
                      <Line line={{ id: `${si}-${li}`, text: l }} hits={results} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <div className="lab-sec">
            <p className="lab-h">Skills</p>
            <p>
              <Line line={{ id: "skills", text: role.cv.skills }} hits={results} />
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
