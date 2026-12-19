import { useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Logo from "../brand/Logo";
import HeroLab from "./HeroLab";
import HeroScan from "./HeroScan";
import TemplateShelf from "../cv/TemplateShelf";
import { LAYOUTS } from "../../lib/templates";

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
      <div className="container">
        <div className="hero-photo">
          <picture>
            <source media="(max-width: 700px)" srcSet="/img/hero-handover-sm.webp" />
            <img className="hero-img" src="/img/hero-handover.webp" alt="" fetchPriority="high" />
          </picture>
          <div className="hero-copy">
            <h1 className="hero-title">Paste a job. See where your CV answers it.</h1>
            <p className="hero-sub">
              CVision reads the job and your CV side by side, ties every requirement to the line that
              proves it, and tells you whether to apply, sharpen your CV, or learn first.
            </p>
            <div className="hero-actions">
              <Link to={links.check} className="btn btn-primary btn-lg">
                Check my CV
              </Link>
              <Link to={links.build} className="btn btn-glass btn-lg">
                Build a CV
              </Link>
            </div>
          </div>
          <HeroScan />
        </div>
        <div className="hero-lab" id="try">
          <p className="hero-lab-note">Try it here. Pick a job, or paste your own.</p>
          <HeroLab checkLink={links.check} />
        </div>
      </div>
    </section>
  );
}

function StepJob() {
  return (
    <div className="sv sv-job">
      <p className="sv-kicker">Job description</p>
      <p className="sv-title">Frontend Engineer</p>
      <p className="sv-line">
        <span className="sv-u">3+ years building with React</span> and
      </p>
      <p className="sv-line">
        <span className="sv-u">TypeScript</span>. Experience designing
      </p>
      <p className="sv-line">
        <span className="sv-u">REST APIs</span> and running
      </p>
      <p className="sv-line">
        <span className="sv-u sv-u-red">Kubernetes</span> in production.
      </p>
    </div>
  );
}

function StepFile() {
  return (
    <div className="sv sv-file">
      <div className="sv-drop">
        <span className="sv-doc" />
        <span className="sv-fname">
          <strong>Jordan_Ellis_CV.pdf</strong>
          <span>PDF, 182 KB</span>
        </span>
        <span className="sv-ok" />
      </div>
      <div className="sv-progress">
        <span />
      </div>
      <p className="sv-meta">Read 2 pages, 31 lines of experience</p>
    </div>
  );
}

function StepVerdict() {
  return (
    <div className="sv sv-verdict">
      <div className="sv-bar">
        {["met", "met", "met", "met", "missing"].map((x, i) => (
          <span key={i} data-state={x} />
        ))}
      </div>
      <p className="sv-vtitle">You can optimize</p>
      <p className="sv-meta">4 of 5 requirements have evidence. Kubernetes is the gap.</p>
      <p className="sv-actions">
        <span>Optimize CV</span>
        <span>See the gap</span>
      </p>
    </div>
  );
}

const STEPS = [
  {
    title: "Paste the job description",
    body: "Copy it straight from the listing. CVision pulls out each thing the employer is asking for.",
    visual: <StepJob />,
  },
  {
    title: "Add your CV",
    body: "Upload the PDF or Word file you already have. There's nothing to fill in by hand.",
    visual: <StepFile />,
  },
  {
    title: "Read the verdict",
    body: "Every requirement is matched to the line in your CV that proves it, and you get a clear next step.",
    visual: <StepVerdict />,
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="section">
      <div className="container">
        <h2 className="section-title">How it works</h2>
        <p className="section-lead">About a minute, start to finish.</p>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="step">
              {s.visual}
              <div className="step-text">
                <span className="step-num" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="step-title">{s.title}</h3>
                  <p className="step-body">{s.body}</p>
                </div>
              </div>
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
    <section className="promise">
      <div className="container promise-inner">
        <div className="promise-copy">
          <h2 className="promise-line">CVision never adds a skill you don't have.</h2>
          <p className="promise-body">
            Optimizing means rewording, reordering and bringing forward what's already true. If it
            isn't in your CV, it won't be in your new one. Recruiters notice, and so do interviewers.
          </p>
        </div>

        <figure className="diff" aria-label="Example of an optimized line">
          <div className="diff-row">
            <p className="diff-k">Your CV says</p>
            <p className="diff-old">Worked on the booking app. Used React. Around 40k users.</p>
          </div>
          <div className="diff-row">
            <p className="diff-k">CVision writes</p>
            <p className="diff-new">
              Built the <mark>React</mark> booking app used daily by <mark>40,000 people</mark>.
            </p>
            <p className="diff-src">Every word traced to the line above.</p>
          </div>
          <div className="diff-row diff-row-no">
            <p className="diff-k">The job asks for, but you don't have</p>
            <p className="diff-gap">
              <s>Kubernetes</s>
              <span>Not added. Listed as a skill to learn.</span>
            </p>
          </div>
        </figure>
      </div>
    </section>
  );
}

const SHELF = LAYOUTS.map((l) => ({ ...l, id: l.key, layout: l.key }));

export function Templates() {
  const links = useStartLinks();
  const navigate = useNavigate();
  return (
    <section id="templates" className="section">
      <div className="container">
        <h2 className="section-title">Or start from a clean template</h2>
        <p className="section-lead">
          Every template below is a real page, filled in. Write your details once, switch layouts
          freely, and download the PDF for free.
        </p>
        <TemplateShelf items={SHELF} onUse={() => navigate(links.build)} />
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
        <div className="faq-head">
          <h2 className="section-title">Questions</h2>
          <p className="section-lead">The short answers. Still unsure? Try the demo at the top, no account needed.</p>
          <a href="#try" className="btn btn-secondary">
            Try the demo
          </a>
        </div>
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
    <section className="final">
      <div className="container">
        <div className="final-panel">
          <div className="final-copy">
            <h2 className="final-title">Check your CV against a job you actually want.</h2>
            <p className="final-sub">Paste the listing, add your CV, and know where you stand in about a minute.</p>
          </div>
          <Link to={links.check} className="final-box">
            <span className="final-fake">Paste a job description...</span>
            <span className="btn btn-primary">Check my CV</span>
          </Link>
          <div className="final-sheets" aria-hidden="true">
            <span />
            <span />
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const links = useStartLinks();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo size={28} />
            <p>Know if you fit the job before you apply. Honest CV checks and clean templates.</p>
          </div>
          <nav aria-label="Footer" className="footer-cols">
            <div>
              <h3>Product</h3>
              <Link to={links.check}>Check a CV</Link>
              <Link to={links.build}>Build a CV</Link>
              <a href="#templates">Templates</a>
            </div>
            <div>
              <h3>Learn</h3>
              <a href="#how">How it works</a>
              <a href="#outcomes">Results</a>
              <a href="#faq">Questions</a>
            </div>
            <div>
              <h3>Account</h3>
              <Link to="/login">Log in</Link>
              <Link to="/signup">Create account</Link>
            </div>
          </nav>
        </div>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} CVision</p>
          <a href="#top" onClick={(e) => (e.preventDefault(), window.scrollTo({ top: 0, behavior: "smooth" }))}>
            Back to top
          </a>
        </div>
      </div>
    </footer>
  );
}
