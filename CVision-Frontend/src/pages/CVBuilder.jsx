import { useEffect, useId, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
import { CVDocument, PaperPreview } from "../components/cv/CVDocument";
import ChangesPanel from "../components/analysis/ChangesPanel";
import { LAYOUTS, layoutKey } from "../lib/templates";
import { downloadCvPdf } from "../lib/cvPdf";
import "./builder.css";

const EMPTY = {
  personal_info: { full_name: "", email: "", phone: "", address: "", linkedin: "", website: "" },
  summary: "",
  experience: [],
  education: [],
  skills: [],
  certifications: [],
  projects: [],
  languages: [],
};

const NEW_ITEM = {
  experience: { job_title: "", company: "", location: "", start_date: "", end_date: "", description: "" },
  education: { degree: "", institution: "", location: "", graduation_date: "", gpa: "" },
  projects: { name: "", description: "", technologies: [], link: "" },
  certifications: { name: "", issuer: "", date: "" },
  languages: { language: "", proficiency: "" },
};

/** Fill gaps so older or AI-generated CVs always have every field. */
function normalize(data) {
  const d = { ...EMPTY, ...(data || {}) };
  d.personal_info = { ...EMPTY.personal_info, ...(d.personal_info || {}) };
  for (const k of ["experience", "education", "skills", "certifications", "projects", "languages"]) {
    d[k] = Array.isArray(d[k]) ? d[k] : [];
  }
  d.summary = d.summary || "";
  return d;
}

function Text({ label, value, onChange, type = "text", placeholder, wide, autoComplete }) {
  const id = useId();
  return (
    <div className={`field${wide ? " field-wide" : ""}`}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="input"
        type={type}
        value={value || ""}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Area({ label, value, onChange, placeholder, rows = 4 }) {
  const id = useId();
  return (
    <div className="field field-wide">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className="textarea"
        style={{ minHeight: rows * 26 }}
        value={value || ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Repeat({ title, items, onAdd, onRemove, addLabel, render, itemLabel }) {
  return (
    <section className="ed-section">
      <h3 className="ed-title">{title}</h3>
      {items.map((item, i) => (
        <div key={i} className="ed-item">
          <div className="ed-item-head">
            <span className="ed-item-label">{itemLabel(item, i)}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRemove(i)}>
              Remove
            </button>
          </div>
          <div className="ed-fields">{render(item, i)}</div>
        </div>
      ))}
      <button type="button" className="btn btn-secondary btn-sm ed-add" onClick={onAdd}>
        {addLabel}
      </button>
    </section>
  );
}

function TagInput({ label, values, onChange, placeholder }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const parts = draft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()));
    if (parts.length) onChange([...values, ...parts]);
    setDraft("");
  };
  return (
    <div className="field field-wide">
      <label className="field-label" htmlFor="tag-input">
        {label}
      </label>
      <div className="tags">
        {values.map((v, i) => (
          <span key={v + i} className="tag">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((_, j) => j !== i))}>
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </span>
        ))}
        <input
          id="tag-input"
          className="tags-input"
          value={draft}
          placeholder={values.length ? "Add another" : placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            } else if (e.key === "Backspace" && !draft && values.length) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={add}
        />
      </div>
      <p className="field-hint">Press Enter or comma after each skill.</p>
    </div>
  );
}

const AUTOSAVE_MS = 1500;

const nameOf = (cv, cvName) => cvName.trim() || cv.personal_info.full_name.trim() || "My CV";

export default function CVBuilder() {
  const { layout: routeLayout } = useParams();
  const [params, setParams] = useSearchParams();
  const { token } = useAuth();
  const toast = useToast();

  const [cvId, setCvId] = useState(params.get("cvId"));
  const [layout, setLayout] = useState(layoutKey(routeLayout));
  const [cvName, setCvName] = useState("");
  const [cv, setCv] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  // "idle" | "saving" | "saved" | "error" | "conflict"
  const [saveState, setSaveState] = useState("idle");
  const [saveError, setSaveError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Refs hold what async saves need without going stale between renders.
  const savedSnapshot = useRef("");
  const version = useRef(0); // the server version our last load or save saw
  const idRef = useRef(params.get("cvId"));
  const inFlight = useRef(null);
  const again = useRef(false);
  const conflict = useRef(false);
  const loaded = useRef(false); // nothing is "unsaved" until the CV (or the blank form) has loaded
  const failedSnapshot = useRef(null); // after a failed save, retry only once something changes

  const snapshot = JSON.stringify({ cv, cvName, layout });
  const dirty = !loading && snapshot !== savedSnapshot.current;
  const latest = useRef({});
  latest.current = { cv, cvName, layout, snapshot };

  const applyServer = (data) => {
    const n = normalize(data.cv_data);
    const l = layoutKey(data.layout);
    setCv(n);
    setCvName(data.cv_name);
    setLayout(l);
    version.current = data.version;
    savedSnapshot.current = JSON.stringify({ cv: n, cvName: data.cv_name, layout: l });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (idRef.current) {
          const data = await api(`/api/cv/${idRef.current}`, { token });
          if (!cancelled) applyServer(data);
        } else {
          savedSnapshot.current = JSON.stringify({ cv: EMPTY, cvName: "", layout: layoutKey(routeLayout) });
        }
      } catch (err) {
        if (!cancelled) setLoadError(err.message);
      } finally {
        if (!cancelled) {
          loaded.current = true;
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Save what's on screen now. Only one save runs at a time; edits made during a save are
   * picked up by one more save right after it. `force` overwrites after a conflict.
   */
  const saveNow = async ({ force = false } = {}) => {
    if (inFlight.current) {
      again.current = true;
      return inFlight.current;
    }
    const { cv: c, cvName: n, layout: l, snapshot: snap } = latest.current;
    if (!force && snap === savedSnapshot.current) return;
    const body = { layout: l, cv_name: nameOf(c, n), cv_data: c };
    setSaveState("saving");
    inFlight.current = (async () => {
      try {
        const res = idRef.current
          ? await api(`/api/cv/${idRef.current}`, { method: "PUT", body: { ...body, version: version.current, force }, token })
          : await api("/api/cv/", { method: "POST", body, token });
        version.current = res.version;
        if (!idRef.current) {
          idRef.current = res.cv_id;
          setCvId(res.cv_id);
          setParams({ cvId: res.cv_id }, { replace: true });
        }
        savedSnapshot.current = snap;
        conflict.current = false;
        setSaveError("");
        setSaveState("saved");
      } catch (err) {
        if (err.status === 409) {
          // Someone saved since we loaded. Stop autosaving until the person decides.
          conflict.current = true;
          setSaveState("conflict");
        } else {
          failedSnapshot.current = snap;
          setSaveError(err.message);
          setSaveState("error");
        }
      } finally {
        inFlight.current = null;
        if (again.current && !conflict.current) {
          again.current = false;
          saveNow();
        }
      }
    })();
    return inFlight.current;
  };
  const saveRef = useRef(saveNow);
  saveRef.current = saveNow;

  // Autosave: a moment after typing stops. Paused while a conflict waits for a decision,
  // and after a failed save until the next edit (so a server error isn't retried in a loop).
  useEffect(() => {
    if (!dirty || conflict.current) return;
    if (saveState === "error" && snapshot === failedSnapshot.current) return;
    const t = setTimeout(() => saveRef.current(), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [snapshot, dirty, saveState]);

  // Leaving the builder inside the app: save what's pending right away.
  useEffect(
    () => () => {
      // (React's dev mode also fakes an unmount right after mounting; `loaded` keeps that from saving.)
      if (loaded.current && latest.current.snapshot !== savedSnapshot.current && !conflict.current) saveRef.current();
    },
    []
  );

  // Closing the tab with edits not yet saved: ask first.
  useEffect(() => {
    if (!dirty && saveState !== "saving") return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, saveState]);

  // Ctrl/Cmd + S saves now instead of opening the browser's "Save page" dialog.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!conflict.current) saveRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const loadLatest = async () => {
    try {
      applyServer(await api(`/api/cv/${idRef.current}`, { token }));
      conflict.current = false;
      setSaveState("saved");
      toast.success("Loaded the latest version");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const keepMine = async () => {
    conflict.current = false;
    await saveNow({ force: true });
  };

  const setInfo = (field, value) => setCv((c) => ({ ...c, personal_info: { ...c.personal_info, [field]: value } }));
  const setList = (key, list) => setCv((c) => ({ ...c, [key]: list }));
  const updateItem = (key, i, field, value) =>
    setCv((c) => ({ ...c, [key]: c[key].map((it, j) => (j === i ? { ...it, [field]: value } : it)) }));
  const addItem = (key) => setCv((c) => ({ ...c, [key]: [...c[key], { ...NEW_ITEM[key] }] }));
  const removeItem = (key, i) => setCv((c) => ({ ...c, [key]: c[key].filter((_, j) => j !== i) }));

  const name = nameOf(cv, cvName);

  const download = async () => {
    if (!cv.personal_info.full_name.trim()) {
      toast.error("Add your full name before downloading.");
      return;
    }
    setDownloading(true);
    try {
      // Printed from exactly what's on screen, saved or not.
      await downloadCvPdf({ cv, layout, name, token });
      toast.success("PDF downloaded");
    } catch (err) {
      toast.error(`Couldn't create the PDF: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const status =
    saveState === "conflict"
      ? { text: "Not saved", tone: "warn" }
      : saveState === "error"
        ? { text: "Couldn't save", tone: "warn" }
        : saveState === "saving"
          ? { text: "Saving…", tone: "" }
          : dirty
            ? { text: "Unsaved changes", tone: "" }
            : cvId
              ? { text: "All changes saved", tone: "ok" }
              : { text: "", tone: "" };

  const actions = (
    <>
      <span className={`save-state${status.tone ? ` is-${status.tone}` : ""}`} aria-live="polite">
        {status.text}
        {saveState === "error" && (
          <button type="button" className="link-btn" onClick={() => saveNow()}>
            Retry
          </button>
        )}
      </span>
      <button type="button" className="btn btn-primary btn-sm" onClick={download} disabled={downloading || loading}>
        {downloading ? <span className="spinner" aria-label="Preparing PDF" /> : "Download PDF"}
      </button>
    </>
  );

  if (loading || loadError) {
    return (
      <AppShell title="CV builder">
        {loadError ? (
          <div className="panel empty">
            <h3>This CV couldn&apos;t be opened</h3>
            <p>{loadError}</p>
            <Link to="/dashboard" className="btn btn-secondary">
              Back to overview
            </Link>
          </div>
        ) : (
          <div className="route-loading">
            <span className="spinner" />
          </div>
        )}
      </AppShell>
    );
  }

  const p = cv.personal_info;

  return (
    <AppShell title={name} actions={actions} wide>
      <div className="builder" data-preview={showPreview}>
        <div className="editor">
          <div className="ed-top">
            <Link to="/templates" className="btn btn-ghost btn-sm ed-back">
              All templates
            </Link>
            <button type="button" className="btn btn-secondary btn-sm ed-preview-toggle" onClick={() => setShowPreview((s) => !s)}>
              {showPreview ? "Back to editing" : "Preview"}
            </button>
          </div>

          {saveState === "conflict" && (
            <div className="notice notice-error ed-conflict" role="alert">
              <div>
                <p>
                  <strong>This CV was changed somewhere else</strong>, in another tab or on another device, after you
                  opened it. Your latest edits here aren&apos;t saved yet.
                </p>
                <div className="ed-conflict-actions">
                  <button type="button" className="btn btn-primary btn-sm" onClick={keepMine}>
                    Keep my version
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={loadLatest}>
                    Load the other version
                  </button>
                </div>
              </div>
            </div>
          )}
          {saveState === "error" && saveError && (
            <p className="notice notice-error" role="alert">
              Couldn&apos;t save: {saveError}
            </p>
          )}

          <section className="ed-section">
            <h3 className="ed-title">CV settings</h3>
            <div className="ed-fields">
              <Text label="CV name" value={cvName} onChange={setCvName} placeholder={name} />
              <div className="field">
                <label className="field-label" htmlFor="tpl-select">
                  Template
                </label>
                <select id="tpl-select" className="select" value={layout} onChange={(e) => setLayout(e.target.value)}>
                  {LAYOUTS.map((l) => (
                    <option key={l.key} value={l.key}>
                      {l.name}: {l.use}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="ed-section">
            <h3 className="ed-title">Personal details</h3>
            <div className="ed-fields">
              <Text label="Full name" value={p.full_name} onChange={(v) => setInfo("full_name", v)} autoComplete="name" wide />
              <Text label="Email" type="email" value={p.email} onChange={(v) => setInfo("email", v)} autoComplete="email" />
              <Text label="Phone" type="tel" value={p.phone} onChange={(v) => setInfo("phone", v)} autoComplete="tel" />
              <Text label="Location" value={p.address} onChange={(v) => setInfo("address", v)} placeholder="City, country" />
              <Text label="LinkedIn" value={p.linkedin} onChange={(v) => setInfo("linkedin", v)} placeholder="linkedin.com/in/you" />
              <Text label="Website" value={p.website} onChange={(v) => setInfo("website", v)} wide />
            </div>
          </section>

          <section className="ed-section">
            <h3 className="ed-title">Summary</h3>
            <div className="ed-fields">
              <Area
                label="Professional summary"
                value={cv.summary}
                onChange={(v) => setCv((c) => ({ ...c, summary: v }))}
                placeholder="Two or three sentences on who you are and what you're best at."
              />
            </div>
          </section>

          <Repeat
            title="Experience"
            items={cv.experience}
            addLabel="Add a role"
            onAdd={() => addItem("experience")}
            onRemove={(i) => removeItem("experience", i)}
            itemLabel={(e, i) => e.job_title || e.company || `Role ${i + 1}`}
            render={(e, i) => (
              <>
                <Text label="Job title" value={e.job_title} onChange={(v) => updateItem("experience", i, "job_title", v)} />
                <Text label="Company" value={e.company} onChange={(v) => updateItem("experience", i, "company", v)} />
                <Text label="Start" value={e.start_date} onChange={(v) => updateItem("experience", i, "start_date", v)} placeholder="Jan 2022" />
                <Text label="End" value={e.end_date} onChange={(v) => updateItem("experience", i, "end_date", v)} placeholder="Present" />
                <Text label="Location" value={e.location} onChange={(v) => updateItem("experience", i, "location", v)} wide />
                <Area
                  label="What you did"
                  value={e.description}
                  onChange={(v) => updateItem("experience", i, "description", v)}
                  placeholder="Lead with results: what you built or changed, and the effect it had."
                />
              </>
            )}
          />

          <Repeat
            title="Education"
            items={cv.education}
            addLabel="Add education"
            onAdd={() => addItem("education")}
            onRemove={(i) => removeItem("education", i)}
            itemLabel={(e, i) => e.degree || e.institution || `Education ${i + 1}`}
            render={(e, i) => (
              <>
                <Text label="Degree" value={e.degree} onChange={(v) => updateItem("education", i, "degree", v)} />
                <Text label="School" value={e.institution} onChange={(v) => updateItem("education", i, "institution", v)} />
                <Text label="Graduated" value={e.graduation_date} onChange={(v) => updateItem("education", i, "graduation_date", v)} />
                <Text label="Grade or GPA" value={e.gpa} onChange={(v) => updateItem("education", i, "gpa", v)} />
              </>
            )}
          />

          <section className="ed-section">
            <h3 className="ed-title">Skills</h3>
            <div className="ed-fields">
              <TagInput label="Skills" values={cv.skills} onChange={(v) => setList("skills", v)} placeholder="e.g. React, SQL, public speaking" />
            </div>
          </section>

          <Repeat
            title="Projects"
            items={cv.projects}
            addLabel="Add a project"
            onAdd={() => addItem("projects")}
            onRemove={(i) => removeItem("projects", i)}
            itemLabel={(e, i) => e.name || `Project ${i + 1}`}
            render={(e, i) => (
              <>
                <Text label="Name" value={e.name} onChange={(v) => updateItem("projects", i, "name", v)} />
                <Text label="Link" value={e.link} onChange={(v) => updateItem("projects", i, "link", v)} />
                <Area label="Description" value={e.description} onChange={(v) => updateItem("projects", i, "description", v)} rows={3} />
                <Text
                  label="Tools used"
                  value={(e.technologies || []).join(", ")}
                  onChange={(v) => updateItem("projects", i, "technologies", v.split(",").map((s) => s.trimStart()))}
                  placeholder="Comma separated"
                  wide
                />
              </>
            )}
          />

          <Repeat
            title="Certifications"
            items={cv.certifications}
            addLabel="Add a certification"
            onAdd={() => addItem("certifications")}
            onRemove={(i) => removeItem("certifications", i)}
            itemLabel={(e, i) => e.name || `Certification ${i + 1}`}
            render={(e, i) => (
              <>
                <Text label="Name" value={e.name} onChange={(v) => updateItem("certifications", i, "name", v)} />
                <Text label="Issued by" value={e.issuer} onChange={(v) => updateItem("certifications", i, "issuer", v)} />
                <Text label="Date" value={e.date} onChange={(v) => updateItem("certifications", i, "date", v)} />
              </>
            )}
          />

          <Repeat
            title="Languages"
            items={cv.languages}
            addLabel="Add a language"
            onAdd={() => addItem("languages")}
            onRemove={(i) => removeItem("languages", i)}
            itemLabel={(e, i) => e.language || `Language ${i + 1}`}
            render={(e, i) => (
              <>
                <Text label="Language" value={e.language} onChange={(v) => updateItem("languages", i, "language", v)} />
                <Text label="Level" value={e.proficiency} onChange={(v) => updateItem("languages", i, "proficiency", v)} placeholder="Native, fluent, basic" />
              </>
            )}
          />
        </div>

        <aside className="preview" aria-label="Live preview">
          <ChangesPanel cvId={cvId} />
          <PaperPreview className="pv-paper" paged>
            <CVDocument cv={cv} layout={layout} />
          </PaperPreview>
          <p className="preview-note">
            This is your PDF: it&apos;s printed from this same preview. Page breaks are shown where they&apos;ll fall,
            give or take a line.
          </p>
        </aside>
      </div>
    </AppShell>
  );
}
