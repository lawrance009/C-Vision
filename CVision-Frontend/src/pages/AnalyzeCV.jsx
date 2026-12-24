import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import Modal from "../components/ui/Modal";
import { CVDocument, PaperPreview } from "../components/cv/CVDocument";
import { LAYOUTS, SAMPLE_CV } from "../lib/templates";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { verdictOf } from "../lib/verdict";
import VerdictIcon from "../components/ui/VerdictIcon";
import LearningPlan from "../components/analysis/LearningPlan";
import RecheckButton, { ProgressNote, SupersededNote } from "../components/analysis/Recheck";
import { Provenance, ScoreMath, VerdictWhy, WhatIf } from "../components/analysis/Explain";
import {
  AiFillCheckCircle,
  AiOutlineBulb,
  AiOutlineCheck,
  AiOutlineCloseCircle,
  AiOutlineCloudUpload,
  AiOutlineExclamationCircle,
  AiOutlineFilePdf,
} from "react-icons/ai";
import "./analyze.css";

const LIST_ICON = { met: AiFillCheckCircle, missing: AiOutlineExclamationCircle, next: AiOutlineBulb };

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_JOB_CHARS = 15000;
const STAGES = ["Uploading your CV", "Reading your CV", "Comparing it with the job description"];

function FileDrop({ file, onFile, error }) {
  const inputRef = useRef(null);
  const [over, setOver] = useState(false);

  const pick = (f) => {
    if (!f) return;
    const ext = f.name.split(".").pop().toLowerCase();
    if (!["pdf", "docx"].includes(ext)) return onFile(null, "Upload a PDF or Word (.docx) file.");
    if (f.size > MAX_BYTES) return onFile(null, "That file is over 5 MB. Export a smaller PDF and try again.");
    onFile(f, "");
  };

  return (
    <div
      className="drop"
      data-over={over}
      data-has={!!file}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        pick(e.dataTransfer.files?.[0]);
      }}
    >
      <input
        ref={inputRef}
        id="cv-file"
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {file ? (
        <div className="drop-file">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5Z" />
            <path d="M14 3.5V8h4" />
          </svg>
          <div className="drop-file-text">
            <p className="drop-file-name">{file.name}</p>
            <p className="drop-file-meta">{(file.size / 1024).toFixed(0)} KB</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => inputRef.current?.click()}>
            Replace
          </button>
        </div>
      ) : (
        <label htmlFor="cv-file" className="drop-empty">
          <AiOutlineCloudUpload className="drop-icon" aria-hidden="true" />
          <span className="drop-title">Drop your CV here, or choose a file</span>
          <span className="drop-hint">PDF or Word (.docx), up to 5 MB</span>
        </label>
      )}
      {error && <p className="field-error drop-error">{error}</p>}
    </div>
  );
}

function Progress({ stage }) {
  return (
    <div className="panel progress" role="status" aria-live="polite">
      <ol className="progress-list">
        {STAGES.map((s, i) => (
          <li key={s} data-state={i < stage ? "done" : i === stage ? "active" : "todo"}>
            <span className="progress-dot" aria-hidden="true">
              {i < stage ? (
                <AiOutlineCheck />
              ) : i === stage ? (
                <span className="spinner" />
              ) : null}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <p className="progress-note">This usually takes 15 to 30 seconds.</p>
    </div>
  );
}

function List({ title, items, tone, empty }) {
  return (
    <section className="r-block">
      <h3 className="r-title">{title}</h3>
      {items?.length ? (
        <ul className={`r-list r-list-${tone}`}>
          {items.map((t, i) => {
            const Icon = LIST_ICON[tone] || AiFillCheckCircle;
            return (
              <li key={i}>
                <Icon className="r-icon" aria-hidden="true" />
                <span>{t}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="r-empty">{empty}</p>
      )}
    </section>
  );
}

const DETAIL_LABELS = {
  summary: "Summary",
  skill_analysis: "Skills",
  experience_analysis: "Experience",
  education_analysis: "Education",
  keyword_coverage: "Keywords",
  improvement_areas: "Where to improve",
};

const REQ_STATE = {
  met: { Icon: AiFillCheckCircle, label: "Shown" },
  partial: { Icon: AiOutlineExclamationCircle, label: "Partly shown" },
  missing: { Icon: AiOutlineCloseCircle, label: "Not in your CV" },
};

function Checklist({ title, reqs, points }) {
  if (!reqs.length) return null;
  const met = reqs.filter((r) => r.status === "met").length;
  return (
    <section className="r-block">
      <h3 className="r-title">
        {title} <span className="r-count">{met} of {reqs.length} shown</span>
      </h3>
      <ul className="req-list">
        {reqs.map((r) => {
          const st = REQ_STATE[r.status] || REQ_STATE.missing;
          const pt = points?.[r._i];
          return (
            <li key={r._i} className="req" data-status={r.status}>
              <st.Icon className="req-icon" aria-hidden="true" />
              <div className="req-body">
                <p className="req-name">{r.requirement}</p>
                {r.evidence && <blockquote className="req-quote">{r.evidence}</blockquote>}
                {r.verified === false && (
                  <p className="req-unverified">
                    <span className="req-flag">AI claim not found</span> The AI said your CV shows this, but the line it
                    quoted isn&apos;t in your CV, so it doesn&apos;t count.
                  </p>
                )}
                {r.verified !== false && r.note && (!r.evidence || r.status === "partial") && (
                  <p className="req-note">{r.note}</p>
                )}
              </div>
              <span className="req-side">
                <span className="req-state">{st.label}</span>
                {pt && (
                  <span className="req-pts" title={pt.gain ? `Fully showing this would add ${pt.gain} to your score` : undefined}>
                    {Number.isInteger(pt.earned) ? pt.earned : pt.earned.toFixed(1)} / {pt.possible} pts
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Results({ result, onOptimize, onReset }) {
  const v = verdictOf(result);
  const score = Math.round(result.fit_score);
  const [showDetail, setShowDetail] = useState(false);
  const details = Object.entries(result.detailed_analysis || {}).filter(([, val]) => typeof val === "string" && val.trim());

  return (
    <div className="results">
      <SupersededNote id={result.superseded_by} />
      <header className="verdict-head" data-tone={v.tone}>
        <div>
          <p className="verdict-for">
            {result.job_title ? `${result.job_title}${result.company ? ` at ${result.company}` : ""}` : "Your check"}
          </p>
          <h2 className="verdict-h">{v.title}</h2>
          {result.explanation ? (
            <VerdictWhy explanation={result.explanation} />
          ) : (
            <p className="verdict-advice">{v.advice}</p>
          )}
        </div>
        <div className="score" aria-label={`Fit score ${score} out of 100`}>
          <VerdictIcon verdict={v.key} size="lg" />
          <span className="score-num">{score}</span>
          <span className="score-of">/ 100</span>
        </div>
      </header>
      {result.explanation ? (
        <ScoreMath explanation={result.explanation} requirements={result.requirements} />
      ) : (
        result.score_breakdown && (
          <p className="score-why">
            The score comes from the checklist below: a must-have counts twice as much as a nice-to-have, and a
            requirement that's only partly shown counts half.
          </p>
        )
      )}

      <div className="verdict-actions">
        {v.key !== "apply" && (
          <button type="button" className="btn btn-primary" onClick={onOptimize}>
            Create an optimized CV
          </button>
        )}
        {v.key === "apply" && (
          <button type="button" className="btn btn-secondary" onClick={onOptimize}>
            Create a tailored copy
          </button>
        )}
        {result.can_recheck && !result.superseded_by && <RecheckButton analysisId={result.analysis_id} />}
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          Check another job
        </button>
      </div>

      <ProgressNote progress={result.progress} />

      {result.requirements?.length > 0 && (
        <LearningPlan
          key={result.analysis_id}
          analysisId={result.analysis_id}
          gaps={result.requirements.filter((r) => r.importance === "must" && r.status === "missing").map((r) => r.skill)}
          initial={result.learning_plan}
        />
      )}

      {result.requirements?.length ? (
        <>
          <WhatIf explanation={result.explanation} />
          {(() => {
            // Keep each requirement's original position: the score math is indexed by it.
            const reqs = result.requirements.map((r, i) => ({ ...r, _i: i }));
            const pts = result.explanation?.points;
            return (
              <>
                <Checklist title="Must-haves" reqs={reqs.filter((r) => r.importance === "must")} points={pts} />
                <Checklist title="Nice to have" reqs={reqs.filter((r) => r.importance !== "must")} points={pts} />
              </>
            );
          })()}
          <p className="r-note">Every quote above is checked against your CV. If we can't find it, it doesn't count.</p>
        </>
      ) : (
        <>
          <div className="r-grid">
            <List title="What matches" items={result.strengths} tone="met" empty="No clear matches were found." />
            <List title="What's weak or missing" items={result.weaknesses} tone="missing" empty="Nothing major is missing." />
          </div>

          {result.missing_keywords?.length > 0 && (
            <section className="r-block">
              <h3 className="r-title">Keywords from the job that aren't in your CV</h3>
              <ul className="chips">
                {result.missing_keywords.map((k) => (
                  <li key={k} className="mark mark-missing">
                    {k}
                  </li>
                ))}
              </ul>
              <p className="r-note">Only add these if they're true for you. CVision won't add them for you.</p>
            </section>
          )}

        </>
      )}

      <List title="What to do next" items={result.recommendations} tone="next" empty="No recommendations." />

      <Provenance aiModel={result.ai_model} rulesVersion={result.rules_version} />

      {details.length > 0 && (
        <section className="r-block">
          <button
            type="button"
            className="disclosure"
            aria-expanded={showDetail}
            onClick={() => setShowDetail((s) => !s)}
          >
            {showDetail ? "Hide the full analysis" : "Read the full analysis"}
          </button>
          <div className="collapse" data-open={showDetail}>
            <div>
              <dl className="detail">
                {details.map(([k, val]) => (
                  <div key={k}>
                    <dt>{DETAIL_LABELS[k] || k.replace(/_/g, " ")}</dt>
                    <dd>{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default function AnalyzeCV() {
  const { token } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const analysisId = params.get("analysis");

  const location = useLocation();
  // The dashboard can hand over a pasted job description.
  const [job, setJob] = useState(() => ({
    title: "",
    company: "",
    description: String(location.state?.jobText || "").slice(0, MAX_JOB_CHARS),
  }));
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  // The base CV from earlier checks: used unless the user picks another file.
  const [base, setBase] = useState(null);
  const [useBase, setUseBase] = useState(true);

  useEffect(() => {
    api("/api/analysis/resumes", { token })
      .then((list) => setBase(list.find((r) => r.is_base) || null))
      .catch(() => setBase(null));
  }, [token]);
  const [error, setError] = useState("");
  const [stage, setStage] = useState(-1); // -1 idle, 0..2 running
  const [result, setResult] = useState(null);
  const [loadingResult, setLoadingResult] = useState(!!analysisId);

  const [pickTemplate, setPickTemplate] = useState(false);
  const [layout, setLayout] = useState(LAYOUTS[0].key);
  const [creating, setCreating] = useState(false);

  // Reopen a saved check from the URL
  useEffect(() => {
    if (!analysisId) {
      setResult(null);
      return;
    }
    if (result?.analysis_id === analysisId) return;
    setLoadingResult(true);
    api(`/api/analysis/results/${analysisId}`, { token })
      .then(setResult)
      .catch((err) => {
        toast.error(err.message);
        setParams({}, { replace: true });
      })
      .finally(() => setLoadingResult(false));
  }, [analysisId]); // eslint-disable-line react-hooks/exhaustive-deps

  const withBase = useBase && base && !file;
  const ready = job.description.trim().length > 0 && (file || withBase) && stage === -1;

  const run = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setError("");
    try {
      setStage(0);
      let resumeId = base?.resume_id;
      if (!withBase) {
        const form = new FormData();
        form.append("file", file);
        form.append("make_base", "true"); // the CV you check with last becomes your base CV
        const uploaded = await api("/api/analysis/upload", { method: "POST", form, token, timeout: 60000 });
        resumeId = uploaded.resume_id;
        setBase({ resume_id: resumeId, file_name: file.name, is_base: true });
        setUseBase(true);
        setFile(null);
      }

      setStage(1);
      const fd = new FormData();
      fd.append("resume_id", resumeId);
      fd.append("job_description_text", job.description);
      if (job.title.trim()) fd.append("job_title", job.title.trim());
      if (job.company.trim()) fd.append("company", job.company.trim());
      // The read step is quick; move the label on so people see progress during the AI step.
      const t = setTimeout(() => setStage(2), 1200);
      const data = await api("/api/analysis/analyze", { method: "POST", form: fd, token, timeout: 120000 });
      clearTimeout(t);

      const full = { ...data, job_title: job.title.trim() || null, company: job.company.trim() || null };
      setResult(full);
      setParams({ analysis: data.analysis_id }, { replace: false });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message);
    } finally {
      setStage(-1);
    }
  };

  const reset = () => {
    setResult(null);
    setFile(null);
    setJob({ title: "", company: "", description: "" });
    setParams({});
  };

  const openOptimize = useCallback(() => setPickTemplate(true), []);

  const createOptimized = async () => {
    setCreating(true);
    try {
      const fd = new FormData();
      fd.append("analysis_id", result.analysis_id);
      fd.append("layout", layout);
      const data = await api("/api/analysis/create-optimized-cv", { method: "POST", form: fd, token, timeout: 120000 });
      toast.success("Optimized CV created. Review it before you send it.");
      navigate(`/build/${data.layout}?cvId=${data.cv_id}`);
    } catch (err) {
      toast.error(err.message);
      setCreating(false);
    }
  };

  const showForm = !analysisId && !result;

  return (
    <AppShell title="Check a job">
      {loadingResult ? (
        <div className="route-loading">
          <span className="spinner" />
        </div>
      ) : result ? (
        <Results result={result} onOptimize={openOptimize} onReset={reset} />
      ) : showForm && stage >= 0 ? (
        <Progress stage={stage} />
      ) : (
        <form onSubmit={run} className="check" noValidate>
          <div className="page-intro">
            <h2 className="page-title">Check your CV against a job</h2>
            <p className="page-lead">
              Start with the job description, then add your CV. You'll see what matches, what's missing, and what to
              do next.
            </p>
          </div>

          <div className="check-grid">
            <section className="check-col" aria-labelledby="job-h">
              <h3 className="check-h" id="job-h">
                <span className="check-n">1</span> The job
              </h3>
              <div className="check-row">
                <div className="field">
                  <label className="field-label" htmlFor="job-title">
                    Job title <span className="opt">optional</span>
                  </label>
                  <input
                    id="job-title"
                    className="input"
                    value={job.title}
                    onChange={(e) => setJob({ ...job, title: e.target.value })}
                    maxLength={200}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="job-company">
                    Company <span className="opt">optional</span>
                  </label>
                  <input
                    id="job-company"
                    className="input"
                    value={job.company}
                    onChange={(e) => setJob({ ...job, company: e.target.value })}
                    maxLength={200}
                  />
                </div>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="job-desc">
                  Job description
                </label>
                <textarea
                  id="job-desc"
                  className="textarea job-textarea"
                  value={job.description}
                  onChange={(e) => setJob({ ...job, description: e.target.value.slice(0, MAX_JOB_CHARS) })}
                  placeholder="Paste the full listing: responsibilities, requirements, and nice-to-haves."
                  aria-describedby="job-count"
                  required
                />
                <p className="field-hint" id="job-count">
                  {job.description.length.toLocaleString()} / {MAX_JOB_CHARS.toLocaleString()} characters
                </p>
              </div>
            </section>

            <section className="check-col" aria-labelledby="cv-h">
              <h3 className="check-h" id="cv-h">
                <span className="check-n">2</span> Your CV
              </h3>
              {base && useBase && !file ? (
                <div className="base-cv">
                  <AiOutlineFilePdf className="base-cv-icon" aria-hidden="true" />
                  <div className="base-cv-text">
                    <p className="base-cv-name">{base.file_name}</p>
                    <p className="base-cv-meta">Your base CV, used for every check</p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUseBase(false)}>
                    Use another file
                  </button>
                </div>
              ) : (
                <>
                  <FileDrop
                    file={file}
                    error={fileError}
                    onFile={(f, err) => {
                      setFile(f);
                      setFileError(err);
                    }}
                  />
                  {base && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm base-cv-back"
                      onClick={() => {
                        setFile(null);
                        setUseBase(true);
                      }}
                    >
                      Use {base.file_name} instead
                    </button>
                  )}
                </>
              )}
              <p className="check-privacy">
                Only you can see your CV here. <Link to="/privacy">How it&apos;s handled</Link>
              </p>
            </section>
          </div>

          {error && (
            <p className="notice notice-error check-error" role="alert">
              {error}
            </p>
          )}

          <div className="check-submit">
            <button type="submit" className="btn btn-primary btn-lg" disabled={!ready}>
              Check my CV
            </button>
            {!ready && stage === -1 && (
              <p className="field-hint">
                {base ? "Paste the job description to continue." : "Add the job description and your CV to continue."}
              </p>
            )}
          </div>
        </form>
      )}

      <Modal
        open={pickTemplate}
        onClose={() => !creating && setPickTemplate(false)}
        title="Choose a template for your optimized CV"
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setPickTemplate(false)} disabled={creating}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={createOptimized} disabled={creating}>
              {creating ? (
                <>
                  <span className="spinner" /> Writing your CV
                </>
              ) : (
                "Create optimized CV"
              )}
            </button>
          </>
        }
      >
        <p>It uses only what's in your current CV, reworded and reordered for this job.</p>
        <div className="tpl-pick" role="radiogroup" aria-label="Template">
          {LAYOUTS.map((l) => (
            <button
              type="button"
              key={l.key}
              role="radio"
              aria-checked={layout === l.key}
              className="tpl-option"
              onClick={() => setLayout(l.key)}
            >
              <PaperPreview className="pick-paper">
                <CVDocument cv={SAMPLE_CV} layout={l.key} />
              </PaperPreview>
              <span>{l.name}</span>
            </button>
          ))}
        </div>
      </Modal>
    </AppShell>
  );
}
