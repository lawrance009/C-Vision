import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import TemplateShelf from "../components/cv/TemplateShelf";
import { LAYOUTS, layoutFor } from "../lib/templates";
import { api } from "../lib/api";

export default function TemplateSelection() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api("/api/templates/")
      .then((list) => !cancelled && setTemplates(list))
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setTemplates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const load = () => {
    setError("");
    setTemplates(null);
    setAttempt((a) => a + 1);
  };

  return (
    <AppShell title="Build a CV">
      <div className="page-intro">
        <h2 className="page-title">Choose a template</h2>
        <p className="page-lead">You can switch templates later without losing anything you've written.</p>
      </div>

      {error && (
        <div className="notice notice-error" role="alert" style={{ alignItems: "center" }}>
          <span style={{ flex: 1 }}>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {templates === null ? (
        <ul className="tpl-grid" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <li key={i}>
              <div className="skeleton" style={{ aspectRatio: "1 / 1.3", height: "auto", borderRadius: 3 }} />
            </li>
          ))}
        </ul>
      ) : templates.length === 0 && !error ? (
        <div className="panel empty">
          <h3>No templates available</h3>
          <p>Templates haven't been added to this server yet. Run seed_templates.py in the backend folder.</p>
        </div>
      ) : (
        <TemplateShelf
          items={templates.map((t) => {
            const layout = layoutFor(t.category || t.name);
            const info = LAYOUTS.find((l) => l.key === layout);
            return { id: t.template_id, layout, name: t.name, use: t.description || info.use, tags: info.tags };
          })}
          onUse={(t) => navigate(`/build/${t.id}`)}
        />
      )}
    </AppShell>
  );
}
