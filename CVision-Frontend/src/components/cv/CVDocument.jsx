import { useLayoutEffect, useRef, useState } from "react";
import { PAGE1_CONTENT, PAGEN_CONTENT } from "../../lib/page";
import "./cv.css";

const A4_W = 794;
const A4_H = 1123;

const lines = (text = "") =>
  text
    .split(/\n+/)
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
const range = (a, b) => [a, b].filter(Boolean).join(" – ");

function Section({ title, children }) {
  return (
    <section className="cvd-sec">
      <h3 className="cvd-h">{title}</h3>
      <div className="cvd-body">{children}</div>
    </section>
  );
}

function Experience({ items }) {
  return items.map((e, i) => (
    <div key={i} className="cvd-item">
      <div className="cvd-row">
        <p className="cvd-role">
          <strong>{e.job_title || "Role"}</strong>
          {e.company && <span className="cvd-org">{e.company}</span>}
        </p>
        <span className="cvd-date">{range(e.start_date, e.end_date)}</span>
      </div>
      {lines(e.description).length > 0 && (
        <ul className="cvd-bullets">
          {lines(e.description).map((l, j) => (
            <li key={j}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  ));
}

function Education({ items }) {
  return items.map((e, i) => (
    <div key={i} className="cvd-item">
      <div className="cvd-row">
        <p className="cvd-role">
          <strong>{e.degree || "Degree"}</strong>
          {e.institution && <span className="cvd-org">{e.institution}</span>}
        </p>
        <span className="cvd-date">{e.graduation_date}</span>
      </div>
      {e.gpa && <p className="cvd-muted">GPA {e.gpa}</p>}
    </div>
  ));
}

function Projects({ items }) {
  return items.map((p, i) => (
    <div key={i} className="cvd-item">
      <p className="cvd-role">
        <strong>{p.name || "Project"}</strong>
        {p.technologies?.length > 0 && <span className="cvd-org">{p.technologies.join(", ")}</span>}
      </p>
      {p.description && <p>{p.description}</p>}
    </div>
  ));
}

function Certs({ items }) {
  return items.map((c, i) => (
    <div key={i} className="cvd-row">
      <span>{[c.name, c.issuer].filter(Boolean).join(", ")}</span>
      <span className="cvd-date">{c.date}</span>
    </div>
  ));
}

const langText = (items) =>
  items.map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language)).join(", ");

/**
 * One CV, drawn as an A4 page in one of the layouts. Used for template previews,
 * the builder's live preview and the hero. Pixel sizes are for a 794px-wide page;
 * PaperPreview scales it to fit.
 */
export function CVDocument({ cv, layout = "modern" }) {
  const p = cv.personal_info || {};
  const contact = [p.email, p.phone, p.address, p.linkedin, p.website].filter(Boolean);
  const has = (k) => Array.isArray(cv[k]) && cv[k].length > 0;

  const head = (
    <header className="cvd-head">
      <h2 className="cvd-name">{p.full_name || "Your name"}</h2>
      {cv.experience?.[0]?.job_title && <p className="cvd-title">{cv.experience[0].job_title}</p>}
      {layout !== "sidebar" && contact.length > 0 && (
        <p className="cvd-contact">
          {contact.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </p>
      )}
    </header>
  );

  const summary = cv.summary && (
    <Section title="Profile">
      <p>{cv.summary}</p>
    </Section>
  );
  const experience = has("experience") && (
    <Section title="Experience">
      <Experience items={cv.experience} />
    </Section>
  );
  const education = has("education") && (
    <Section title="Education">
      <Education items={cv.education} />
    </Section>
  );
  const projects = has("projects") && (
    <Section title="Projects">
      <Projects items={cv.projects} />
    </Section>
  );
  const certs = has("certifications") && (
    <Section title="Certifications">
      <Certs items={cv.certifications} />
    </Section>
  );

  if (layout === "sidebar") {
    return (
      <article className="cvd" data-layout="sidebar">
        <aside className="cvd-side">
          {head}
          {contact.length > 0 && (
            <Section title="Contact">
              {contact.map((c) => (
                <p key={c}>{c}</p>
              ))}
            </Section>
          )}
          {has("skills") && (
            <Section title="Skills">
              <ul className="cvd-tags">
                {cv.skills.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </Section>
          )}
          {education}
          {has("languages") && (
            <Section title="Languages">
              <p>{langText(cv.languages)}</p>
            </Section>
          )}
        </aside>
        <div className="cvd-main">
          {summary}
          {experience}
          {projects}
          {certs}
        </div>
      </article>
    );
  }

  return (
    <article className="cvd" data-layout={layout}>
      {head}
      {summary}
      {experience}
      {education}
      {has("skills") && (
        <Section title="Skills">
          <p>{cv.skills.join(layout === "swiss" ? " / " : ", ")}</p>
        </Section>
      )}
      {projects}
      {certs}
      {has("languages") && (
        <Section title="Languages">
          <p>{langText(cv.languages)}</p>
        </Section>
      )}
    </article>
  );
}

/** Where page 2, 3... begin in the flowing document, using the PDF's page margins. */
function pageBreaks(contentHeight) {
  const breaks = [];
  for (let y = PAGE1_CONTENT; y < contentHeight; y += PAGEN_CONTENT) breaks.push(y);
  return breaks;
}

/**
 * Scales an A4 page down to the width of its container, keeping it crisp.
 * `paged`: the CV flows past one page (as it will in the PDF) with a marker where each
 * new page starts, instead of being cut off at the bottom of page 1.
 */
export function PaperPreview({ children, className = "", label, paged = false }) {
  const box = useRef(null);
  const page = useRef(null);
  const [scale, setScale] = useState(0);
  const [contentH, setContentH] = useState(A4_H);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / A4_W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!paged || !page.current) return;
    const el = page.current;
    const measure = () => setContentH(el.firstElementChild?.offsetHeight || A4_H);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [paged]);

  const breaks = paged ? pageBreaks(contentH) : [];
  // One page: exactly A4. More: the full flowing height, plus the bottom padding a page would have.
  const height = breaks.length ? contentH + 64 : A4_H;

  return (
    <div
      ref={box}
      className={`paper ${paged ? "paper-paged " : ""}${className}`}
      style={{ aspectRatio: `${A4_W} / ${height}` }}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <div
        ref={page}
        className="paper-page"
        style={{
          width: A4_W,
          height: paged ? "auto" : A4_H,
          transform: `scale(${scale})`,
          "--page1-content": `${PAGE1_CONTENT}px`,
        }}
        aria-hidden={label ? true : undefined}
      >
        {children}
        {breaks.map((y, i) => (
          <div key={y} className="page-break" style={{ top: y }} aria-hidden="true">
            <span>Page {i + 2}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
