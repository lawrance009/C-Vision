import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Modal from "../ui/Modal";
import { CVDocument, PaperPreview } from "./CVDocument";
import { LAYOUT_FILTERS, SAMPLE_CV } from "../../lib/templates";
import "./shelf.css";

/**
 * Templates as real, filled-in pages standing on a shelf. Filter by kind,
 * open one full size, then use it.
 * items: [{ id, layout, name, use, tags }]
 */
export default function TemplateShelf({ items, onUse, useLabel = "Use this template" }) {
  const [filter, setFilter] = useState("All");
  const [open, setOpen] = useState(null);
  const shown = items.filter((t) => filter === "All" || t.tags.includes(filter));

  return (
    <div className="shelf-wrap">
      <div className="shelf-filters" role="group" aria-label="Filter templates">
        {LAYOUT_FILTERS.map((f) => (
          <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f}
          </button>
        ))}
      </div>

      <ul className="shelf">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((t) => (
            <motion.li
              key={t.id}
              layout
              className="shelf-item"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <button type="button" className="stand" onClick={() => setOpen(t)} aria-label={`Preview the ${t.name} template`}>
                <PaperPreview className="stand-sheet">
                  <CVDocument cv={SAMPLE_CV} layout={t.layout} />
                </PaperPreview>
                <span className="stand-zoom" aria-hidden="true">
                  Preview
                </span>
              </button>
              <div className="stand-meta">
                <h3 className="stand-name">{t.name}</h3>
                <p className="stand-use">{t.use}</p>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `${open.name} template` : ""}
        wide
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(null)}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const t = open;
                setOpen(null);
                onUse(t);
              }}
            >
              {useLabel}
            </button>
          </>
        }
      >
        {open && (
          <div className="shelf-preview">
            <PaperPreview className="shelf-big" label={`${open.name} template filled in with a sample CV`}>
              <CVDocument cv={SAMPLE_CV} layout={open.layout} />
            </PaperPreview>
            <div className="shelf-about">
              <p>{open.use}.</p>
              <ul className="shelf-tags">
                {open.tags.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
              <p className="shelf-fine">
                Shown with a sample CV. Your details drop into the same layout, and you can switch templates at any
                time without retyping.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
