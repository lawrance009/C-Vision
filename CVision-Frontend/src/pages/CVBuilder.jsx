import { useEffect, useId, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/ui/Toast";
import { api } from "../lib/api";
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

function Preview({ cv }) {
  const p = cv.personal_info;
  const contact = [p.email, p.phone, p.address, p.linkedin, p.website].filter(Boolean);
  const range = (a, b) => [a, b].filter(Boolean).join(" to ");
  return (
    <div className="pv-sheet" aria-label="Preview of your CV">
      <header className="pv-head">
        <h2 className="pv-name">{p.full_name || "Your name"}</h2>
        {contact.length > 0 && <p className="pv-contact">{contact.join("   ")}</p>}
      </header>
      {cv.summary && (
        <section>
          <h3 className="pv-h">Summary</h3>
          <p>{cv.summary}</p>
        </section>
      )}
      {cv.experience.length > 0 && (
        <section>
          <h3 className="pv-h">Experience</h3>
          {cv.experience.map((e, i) => (
            <div key={i} className="pv-item">
              <p className="pv-row">
                <strong>{[e.job_title, e.company].filter(Boolean).join(", ") || "Role"}</strong>
                <span className="pv-date">{range(e.start_date, e.end_date)}</span>
              </p>
              {e.location && <p className="pv-muted">{e.location}</p>}
              {e.description && <p className="pv-desc">{e.description}</p>}
            </div>
          ))}
        </section>
      )}
      {cv.education.length > 0 && (
        <section>
          <h3 className="pv-h">Education</h3>
          {cv.education.map((e, i) => (
            <div key={i} className="pv-item">
              <p className="pv-row">
                <strong>{[e.degree, e.institution].filter(Boolean).join(", ") || "Degree"}</strong>
                <span className="pv-date">{e.graduation_date}</span>
              </p>
              {e.gpa && <p className="pv-muted">GPA {e.gpa}</p>}
            </div>
          ))}
        </section>
      )}
      {cv.skills.length > 0 && (
        <section>
          <h3 className="pv-h">Skills</h3>
          <p>{cv.skills.join(", ")}</p>
        </section>
      )}
      {cv.projects.length > 0 && (
        <section>
          <h3 className="pv-h">Projects</h3>
          {cv.projects.map((pr, i) => (
            <div key={i} className="pv-item">
              <p className="pv-row">
                <strong>{pr.name || "Project"}</strong>
              </p>
              {pr.description && <p className="pv-desc">{pr.description}</p>}
              {pr.technologies?.length > 0 && <p className="pv-muted">{pr.technologies.join(", ")}</p>}
            </div>
          ))}
        </section>
      )}
      {cv.certifications.length > 0 && (
        <section>
          <h3 className="pv-h">Certifications</h3>
          {cv.certifications.map((c, i) => (
            <p key={i} className="pv-row">
              <span>{[c.name, c.issuer].filter(Boolean).join(", ")}</span>
              <span className="pv-date">{c.date}</span>
            </p>
          ))}
        </section>
      )}
      {cv.languages.length > 0 && (
        <section>
          <h3 className="pv-h">Languages</h3>
          <p>{cv.languages.map((l) => [l.language, l.proficiency].filter(Boolean).join(" (") + (l.proficiency ? ")" : "")).join(", ")}</p>
        </section>
      )}
    </div>
  );
}

export default function CVBuilder() {
  const { templateId: routeTemplateId } = useParams();
  const [params, setParams] = useSearchParams();
  const { token } = useAuth();
  const toast = useToast();

  const [cvId, setCvId] = useState(params.get("cvId"));
  const [templateId, setTemplateId] = useState(routeTemplateId);
  const [templates, setTemplates] = useState([]);
  const [cvName, setCvName] = useState("");
  const [cv, setCv] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const savedSnapshot = useRef("");

  const snapshot = JSON.stringify({ cv, cvName, templateId });
  const dirty = !loading && snapshot !== savedSnapshot.current;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await api("/api/templates/");
        if (!cancelled) setTemplates(list);
        if (cvId) {
          const data = await api(`/api/cv/${cvId}`, { token });
          if (cancelled) return;
          const n = normalize(data.cv_data);
          setCv(n);
          setCvName(data.cv_name);
          setTemplateId(data.template_id);
          savedSnapshot.current = JSON.stringify({ cv: n, cvName: data.cv_name, templateId: data.template_id });
        } else {
          savedSnapshot.current = JSON.stringify({ cv: EMPTY, cvName: "", templateId: routeTemplateId });
        }
      } catch (err) {
        if (!cancelled) toast.error(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const setInfo = (field, value) => setCv((c) => ({ ...c, personal_info: { ...c.personal_info, [field]: value } }));
  const setList = (key, list) => setCv((c) => ({ ...c, [key]: list }));
  const updateItem = (key, i, field, value) =>
    setCv((c) => ({ ...c, [key]: c[key].map((it, j) => (j === i ? { ...it, [field]: value } : it)) }));
  const addItem = (key) => setCv((c) => ({ ...c, [key]: [...c[key], { ...NEW_ITEM[key] }] }));
  const removeItem = (key, i) => setCv((c) => ({ ...c, [key]: c[key].filter((_, j) => j !== i) }));

  const name = cvName.trim() || cv.personal_info.full_name.trim() || "My CV";

  /** Saves the current state and returns the CV id. */
  const save = async ({ quiet = false } = {}) => {
    setSaving(true);
    try {
      const body = { template_id: templateId, cv_data: cv, cv_name: name };
      const res = cvId
        ? await api(`/api/cv/${cvId}`, { method: "PUT", body, token })
        : await api("/api/cv/", { method: "POST", body, token });
      if (!cvId) {
        setCvId(res.cv_id);
        setParams({ cvId: res.cv_id }, { replace: true });
      }
      if (!cvName.trim()) setCvName(name);
      savedSnapshot.current = JSON.stringify({ cv, cvName: cvName.trim() ? cvName : name, templateId });
      if (!quiet) toast.success("CV saved");
      return res.cv_id;
    } catch (err) {
      toast.error(`Couldn't save: ${err.message}`);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    if (!cv.personal_info.full_name.trim()) {
      toast.error("Add your full name before downloading.");
      return;
    }
    setDownloading(true);
    try {
      // Always save first, so the PDF matches what's on screen.
      const id = dirty || !cvId ? await save({ quiet: true }) : cvId;
      if (!id) return;
      const blob = await api(`/api/cv/${id}/pdf`, { token, as: "blob", timeout: 60000 });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name.replace(/[^\w\- ]+/g, "").replace(/\s+/g, "_") || "CV"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("PDF downloaded");
    } catch (err) {
      toast.error(`Couldn't create the PDF: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const actions = (
    <>
      <span className="save-state" aria-live="polite">
        {saving ? "Saving" : dirty ? "Unsaved changes" : cvId ? "Saved" : ""}
      </span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => save()} disabled={saving || loading || (!dirty && !!cvId)}>
        Save
      </button>
      <button type="button" className="btn btn-primary btn-sm" onClick={download} disabled={downloading || loading}>
        {downloading ? <span className="spinner" aria-label="Preparing PDF" /> : "Download PDF"}
      </button>
    </>
  );

  if (loading) {
    return (
      <AppShell title="CV builder">
        <div className="route-loading">
          <span className="spinner" />
        </div>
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

          <section className="ed-section">
            <h3 className="ed-title">CV settings</h3>
            <div className="ed-fields">
              <Text label="CV name" value={cvName} onChange={setCvName} placeholder={name} />
              <div className="field">
                <label className="field-label" htmlFor="tpl-select">
                  Template
                </label>
                <select id="tpl-select" className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  {templates.map((t) => (
                    <option key={t.template_id} value={t.template_id}>
                      {t.name}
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
          <Preview cv={cv} />
          <p className="preview-note">Live preview. The downloaded PDF uses the same content.</p>
        </aside>
      </div>
    </AppShell>
  );
}
