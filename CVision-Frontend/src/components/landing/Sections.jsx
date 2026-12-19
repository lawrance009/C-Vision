import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Logo from "../brand/Logo";
import HeroVision from "./HeroVision";
import TemplateThumb from "../TemplateThumb";

function useStartLinks() {
  const { isAuthenticated } = useAuth();
  return {
    check: isAuthenticated ? "/analyze" : "/signup",
    build: isAuthenticated ? "/templates" : "/signup",
  };
}

export function Hero() {
  const links = useStartLinks();
  return (
    <section className="hero">
      <div className="container hero-grid">
        <div className="hero-copy">
          <h1 className="hero-title">Know if you fit the job before you apply.</h1>
          <p className="hero-sub">
            Paste a job description and add your CV. CVision reads both line by line, then shows
            you exactly what matches, what to sharpen, and what you'd need to learn.
          </p>
          <div className="hero-actions">
            <Link to={links.check} className="btn btn-primary btn-lg">
              Check my CV
            </Link>
            <Link to={links.build} className="btn btn-secondary btn-lg">
              Build a CV
            </Link>
          </div>
          <p className="hero-fine">Works with PDF and Word files. No reformatting needed.</p>
        </div>
        <HeroVision />
      </div>
    </section>
  );
}

const STEPS = [
  {
    title: "Paste the job description",
    body: "Copy it straight from the listing. CVision pulls out each requirement the employer is asking for.",
  },
  {
    title: "Add your CV",
    body: "Upload the PDF or Word file you already have. There's nothing to fill in by hand.",
  },
  {
    title: "Read the verdict",
    body: "Each requirement is marked as met, partly met or missing, next to the line in your CV that proves it.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="section">
      <div className="container">
        <h2 className="section-title">How it works</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step">
              <span className="step-num" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="step-title">{s.title}</h3>
              <p className="step-body">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const OUTCOMES = [
  {
    key: "apply",
    title: "Strong match",
    lead: "Apply.",
    body: "Your CV already shows evidence for what they're asking. Send it as it is.",
    bar: ["met", "met", "met", "met", "met"],
  },
  {
    key: "sharpen",
    title: "You can optimize",
    lead: "Sharpen it first.",
    body: "The skills are there but buried or vague. CVision rewrites your CV for this job, using only what you've actually done.",
    bar: ["met", "met", "met", "partial", "partial"],
  },
  {
    key: "learn",
    title: "Not qualified yet",
    lead: "Learn, then apply.",
    body: "A must-have is missing. You get the gap, a plan to close it, and a way to check again when you're ready.",
    bar: ["met", "met", "met", "missing", "missing"],
  },
];

export function Outcomes() {
  return (
    <section id="outcomes" className="section section-paper">
      <div className="container">
        <h2 className="section-title">Three honest answers</h2>
        <p className="section-lead">
          Most tools give you a score and leave you guessing. CVision tells you what to do next.
        </p>
        <div className="outcomes">
          {OUTCOMES.map((o) => (
            <article key={o.key} className="outcome">
              <div className="outcome-bar" aria-hidden="true">
                {o.bar.map((s, i) => (
                  <span key={i} data-state={s} />
                ))}
              </div>
              <h3 className="outcome-title">{o.title}</h3>
              <p className="outcome-lead">{o.lead}</p>
              <p className="outcome-body">{o.body}</p>
            </article>
          ))}
        </div>
        <p className="outcome-legend">
          <span className="legend-key" data-state="met" /> met
          <span className="legend-key" data-state="partial" /> partly met
          <span className="legend-key" data-state="missing" /> missing
        </p>
      </div>
    </section>
  );
}

export function Promise() {
  return (
    <section className="section promise">
      <div className="container promise-inner">
        <p className="promise-line">CVision never adds a skill you don't have.</p>
        <p className="promise-body">
          Optimizing means rewording, reordering and bringing forward what's already true. If it
          isn't in your CV, it won't be in your new one. Recruiters notice, and so do interviewers.
        </p>
      </div>
    </section>
  );
}

const TEMPLATES = [
  { key: "classic", name: "Classic", use: "Law, finance, public sector" },
  { key: "modern", name: "Modern", use: "Tech and product roles" },
  { key: "compact", name: "Compact", use: "Lots of experience, one page" },
  { key: "minimal", name: "Minimal", use: "Design and creative work" },
];

export function Templates() {
  const links = useStartLinks();
  return (
    <section id="templates" className="section">
      <div className="container">
        <div className="templates-head">
          <div>
            <h2 className="section-title">Or start from a clean template</h2>
            <p className="section-lead">
              Fill in your details once, switch layouts freely, and download a PDF that reads well
              for people and for applicant tracking systems.
            </p>
          </div>
          <Link to={links.build} className="btn btn-secondary">
            Browse templates
          </Link>
        </div>
        <ul className="templates">
          {TEMPLATES.map((t) => (
            <li key={t.key} className="template">
              <TemplateThumb kind={t.key} />
              <h3 className="template-name">{t.name}</h3>
              <p className="template-use">{t.use}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const FAQS = [
  {
    q: "What files can I upload?",
    a: "PDF or Word (.docx). If your CV is a scanned image, export it as a text PDF first so it can be read.",
  },
  {
    q: "Will it make things up to raise my score?",
    a: "No. The optimized CV only uses experience and skills found in the CV you uploaded. Anything missing is listed as a gap, not invented.",
  },
  {
    q: "Does a strong match mean I'll get the job?",
    a: "It means your CV shows clear evidence for what the listing asks for, which gets you past the first screen more often. The interview is still yours to win.",
  },
  {
    q: "Who can see my CV?",
    a: "Only you. Your CVs and results are tied to your account and aren't shared with employers or anyone else.",
  },
  {
    q: "Can I use it without a job description?",
    a: "Yes, for building a CV from a template. Checking your fit needs a job description, because that's what your CV is measured against.",
  },
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li className="faq-item" data-open={open}>
      <h3>
        <button
          type="button"
          className="faq-q"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
        >
          <span>{q}</span>
          <svg className="faq-icon" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 10h10" />
            <path className="faq-icon-v" d="M10 5v10" />
          </svg>
        </button>
      </h3>
      <div className="faq-a" id={id} role="region" aria-hidden={!open}>
        <div>
          <p>{a}</p>
        </div>
      </div>
    </li>
  );
}

export function Faq() {
  return (
    <section id="faq" className="section section-paper">
      <div className="container faq-grid">
        <h2 className="section-title">Questions</h2>
        <ul className="faq">
          {FAQS.map((f) => (
            <FaqItem key={f.q} {...f} />
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FinalCta() {
  const links = useStartLinks();
  return (
    <section className="section final-cta">
      <div className="container final-inner">
        <h2 className="final-title">Check your CV against a job you actually want.</h2>
        <Link to={links.check} className="btn btn-primary btn-lg">
          Check my CV
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <Logo size={24} />
        <nav aria-label="Footer" className="footer-links">
          <a href="#how">How it works</a>
          <a href="#outcomes">Results</a>
          <a href="#templates">Templates</a>
          <a href="#faq">Questions</a>
        </nav>
        <p className="footer-fine">© {new Date().getFullYear()} CVision</p>
      </div>
    </footer>
  );
}
