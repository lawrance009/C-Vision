import { useNavigate } from "react-router-dom";
import AppShell from "../components/app/AppShell";
import TemplateShelf from "../components/cv/TemplateShelf";
import { LAYOUTS } from "../lib/templates";

/** Layouts are defined in code (lib/templates.js), so there is nothing to load or fail here. */
export default function TemplateSelection() {
  const navigate = useNavigate();
  return (
    <AppShell title="Build a CV">
      <div className="page-intro">
        <h2 className="page-title">Choose a template</h2>
        <p className="page-lead">You can switch templates later without losing anything you&apos;ve written.</p>
      </div>
      <TemplateShelf
        items={LAYOUTS.map((l) => ({ id: l.key, layout: l.key, name: l.name, use: l.use, tags: l.tags }))}
        onUse={(t) => navigate(`/build/${t.layout}`)}
      />
    </AppShell>
  );
}
